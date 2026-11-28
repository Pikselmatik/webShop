-- Yeni üyeler yönetici onayı bekler (Baran, 2026-11-28).
-- Onaylanmamış kullanıcı giriş yapabilir ve profilini düzenleyebilir,
-- ancak fiyatları göremez ve sipariş veremez.

create type public.approval_status as enum ('pending', 'approved', 'rejected');

alter table public.profiles
  add column approval_status public.approval_status not null default 'pending',
  add column approved_at timestamptz,
  add column approved_by uuid references public.profiles (id) on delete set null;

-- Mevcut yöneticiler onaylı sayılır.
update public.profiles set approval_status = 'approved', approved_at = now() where role = 'admin';

create index profiles_approval_status_idx on public.profiles (approval_status, created_at desc);

-- Oturumdaki kullanıcı fiyat görebilir / sipariş verebilir mi?
create or replace function public.is_approved_customer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and (p.approval_status = 'approved' or p.role = 'admin')
  );
$$;

revoke execute on function public.is_approved_customer() from public, anon;
grant execute on function public.is_approved_customer() to authenticated;

-- Onay alanlarını yalnız yönetici değiştirebilir.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role
      or new.plan_tier is distinct from old.plan_tier
      or new.subscription_status is distinct from old.subscription_status
      or new.approval_status is distinct from old.approval_status
      or new.approved_at is distinct from old.approved_at
      or new.approved_by is distinct from old.approved_by
      or new.id is distinct from old.id)
     and current_user in ('authenticated', 'anon')
     and not public.is_admin() then
    raise exception 'Bu alanları değiştirme yetkiniz yok' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Fiyatlar: yalnız onaylı müşteri ve yönetici.
drop policy "product_prices: giriş yapmış kullanıcılar görür" on public.product_prices;
create policy "product_prices: onaylı müşteri ve admin görür"
  on public.product_prices for select to authenticated
  using ((select public.is_approved_customer()));

-- Sipariş: onay kontrolü place_order içinde.
create or replace function public.place_order(p_items jsonb, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_order_id uuid;
  v_item record;
  v_total numeric(12, 2) := 0;
begin
  if v_user is null then
    raise exception 'Sipariş vermek için giriş yapmalısınız' using errcode = '42501';
  end if;

  select * into v_profile from public.profiles where id = v_user;
  if not found then
    raise exception 'Profil bulunamadı' using errcode = '42501';
  end if;

  if v_profile.approval_status <> 'approved' and v_profile.role <> 'admin' then
    raise exception 'Hesabınız yönetici onayı bekliyor; onaylandıktan sonra sipariş verebilirsiniz' using errcode = '42501';
  end if;

  if btrim(v_profile.full_name) = ''
     or btrim(v_profile.phone) = ''
     or btrim(v_profile.address) = ''
     or btrim(v_profile.country) = '' then
    raise exception 'Sipariş için ad soyad, telefon, adres ve ülke bilgileri zorunludur' using errcode = '22023';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Sepet boş' using errcode = '22023';
  end if;

  insert into public.orders (
    user_id, total, shipping_full_name, shipping_phone, shipping_address,
    shipping_country, tax_number, account_code, note
  ) values (
    v_user, 0, v_profile.full_name, v_profile.phone, v_profile.address,
    v_profile.country, v_profile.tax_number, v_profile.account_code, nullif(btrim(p_note), '')
  ) returning id into v_order_id;

  for v_item in
    select (e ->> 'product_id')::uuid as product_id, sum((e ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) e
    group by 1
  loop
    if v_item.quantity is null or v_item.quantity <= 0 or v_item.quantity > 10000 then
      raise exception 'Geçersiz miktar' using errcode = '22023';
    end if;

    declare
      v_product public.products%rowtype;
      v_price numeric(12, 2);
    begin
      select * into v_product from public.products
        where id = v_item.product_id and is_active
        for update;
      if not found then
        raise exception 'Ürün bulunamadı: %', v_item.product_id using errcode = '22023';
      end if;

      select price into v_price from public.product_prices where product_id = v_product.id;
      if v_price is null then
        raise exception 'Ürünün fiyatı tanımlı değil: %', v_product.name using errcode = '22023';
      end if;

      if v_product.stock < v_item.quantity then
        raise exception 'Yetersiz stok: % (mevcut %)', v_product.name, v_product.stock using errcode = '22023';
      end if;

      update public.products set stock = stock - v_item.quantity where id = v_product.id;

      insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
      values (v_order_id, v_product.id, v_product.name, v_price, v_item.quantity, v_price * v_item.quantity);

      v_total := v_total + v_price * v_item.quantity;
    end;
  end loop;

  update public.orders set total = v_total where id = v_order_id;
  return v_order_id;
end;
$$;

revoke execute on function public.place_order(jsonb, text) from public, anon;
grant execute on function public.place_order(jsonb, text) to authenticated;

-- Yönetici onay / ret işlemi (onaylayanı ve zamanı kaydeder).
create or replace function public.set_customer_approval(p_user_id uuid, p_status public.approval_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yönetici yetkisi gerekir' using errcode = '42501';
  end if;
  update public.profiles
     set approval_status = p_status,
         approved_at = case when p_status = 'approved' then now() else null end,
         approved_by = case when p_status = 'approved' then auth.uid() else null end
   where id = p_user_id;
  if not found then
    raise exception 'Kullanıcı bulunamadı' using errcode = '22023';
  end if;
end;
$$;

revoke execute on function public.set_customer_approval(uuid, public.approval_status) from public, anon;
grant execute on function public.set_customer_approval(uuid, public.approval_status) to authenticated;
