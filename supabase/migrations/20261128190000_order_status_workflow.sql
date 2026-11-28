-- Sipariş kuralları (proje sahibinin talimatı, 2026-11-28):
--   * Siparişler yalnız müşteri hesapları adına verilir; yönetici (ve temsilci kendi adına) sipariş veremez.
--   * Sipariş durumunu satış temsilcisi günceller (kendi girdiği veya müşterisinin siparişi).
--   * "Onay bekliyor" (pending) dışındaki bir durumdan değiştirmek için temsilci gerekçeli talep açar;
--     yönetici onaylarsa temsilci durumu bir kez değiştirebilir.
--   * Müşteri durumu yalnız takip eder. Durum başka yoldan (doğrudan UPDATE) değiştirilemez.

create type public.status_request_state as enum ('pending', 'approved', 'rejected', 'used');

create table public.order_status_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  from_status public.order_status not null,
  to_status public.order_status not null,
  reason text not null check (char_length(btrim(reason)) between 3 and 500),
  state public.status_request_state not null default 'pending',
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create index order_status_requests_order_idx on public.order_status_requests (order_id, created_at desc);
create index order_status_requests_state_idx on public.order_status_requests (state, created_at desc);
-- Bir sipariş için aynı anda tek açık (bekleyen) talep
create unique index order_status_requests_one_pending on public.order_status_requests (order_id) where state = 'pending';

alter table public.order_status_requests enable row level security;
-- Talepler yalnız fonksiyonlarla oluşur / karara bağlanır; doğrudan yazma yetkisi yok.
-- (Supabase yeni tablolara varsayılan olarak tüm yetkileri verir; açıkça daraltılır.)
revoke all on public.order_status_requests from anon, authenticated;
grant select on public.order_status_requests to authenticated;
create policy "order_status_requests: yönetici ve talep eden görür"
  on public.order_status_requests for select to authenticated
  using ((select public.is_admin()) or requested_by = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Sipariş verme: yalnız müşteri hesapları adına; temsilci yalnız kendi müşterisi adına
-- ---------------------------------------------------------------------------
create or replace function public.create_order_internal(
  p_customer_id uuid,
  p_created_by uuid,
  p_items jsonb,
  p_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles%rowtype;
  v_order_id uuid;
  v_item record;
  v_total numeric(12, 2) := 0;
begin
  select * into v_profile from public.profiles where id = p_customer_id;
  if not found then
    raise exception 'Müşteri bulunamadı' using errcode = '42501';
  end if;

  if v_profile.role <> 'customer' then
    raise exception 'Sipariş yalnız müşteri hesapları adına verilebilir' using errcode = '42501';
  end if;

  if v_profile.approval_status <> 'approved' then
    raise exception 'Hesap yönetici onayı bekliyor; onaylandıktan sonra sipariş verilebilir' using errcode = '42501';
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
    user_id, created_by, total, shipping_full_name, shipping_phone, shipping_address,
    shipping_country, tax_number, account_code, note
  ) values (
    p_customer_id, p_created_by, 0, v_profile.full_name, v_profile.phone, v_profile.address,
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

revoke execute on function public.create_order_internal(uuid, uuid, jsonb, text) from public, anon, authenticated;

create or replace function public.place_order_for_customer(p_customer_id uuid, p_items jsonb, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Sipariş vermek için giriş yapmalısınız' using errcode = '42501';
  end if;
  if not (public.is_sales_rep() and public.is_my_customer(p_customer_id)) then
    raise exception 'Bu müşteri adına sipariş verme yetkiniz yok' using errcode = '42501';
  end if;
  return public.create_order_internal(p_customer_id, v_user, p_items, p_note);
end;
$$;

-- ---------------------------------------------------------------------------
-- Sipariş durumu
-- ---------------------------------------------------------------------------
-- Oturumdaki temsilci bu siparişi yönetebilir mi? (kendi girdiği veya müşterisinin siparişi)
create or replace function public.can_manage_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_sales_rep() and exists (
    select 1 from public.orders o
    where o.id = p_order_id
      and (o.created_by = (select auth.uid()) or public.is_my_customer(o.user_id))
  );
$$;
revoke execute on function public.can_manage_order(uuid) from public, anon;
grant execute on function public.can_manage_order(uuid) to authenticated;

-- Durum yalnız set_order_status üzerinden değişebilir (yönetici dahil doğrudan UPDATE engellenir).
create or replace function public.guard_order_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and current_user in ('authenticated', 'anon')
     and coalesce(current_setting('app.order_status_change', true), '') <> 'on' then
    raise exception 'Sipariş durumu yalnız satış temsilcisi tarafından değiştirilebilir' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_order_status() from public, anon, authenticated;

create trigger orders_guard_status
  before update of status on public.orders
  for each row execute function public.guard_order_status();

create or replace function public.set_order_status(p_order_id uuid, p_status public.order_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.order_status;
  v_request uuid;
begin
  if not public.can_manage_order(p_order_id) then
    raise exception 'Bu siparişin durumunu değiştirme yetkiniz yok' using errcode = '42501';
  end if;

  select status into v_current from public.orders where id = p_order_id for update;
  if v_current = p_status then
    raise exception 'Sipariş zaten bu durumda' using errcode = '22023';
  end if;

  if v_current <> 'pending' then
    select id into v_request from public.order_status_requests
      where order_id = p_order_id and state = 'approved'
      order by decided_at desc limit 1;
    if v_request is null then
      raise exception 'Bu değişiklik için yönetici onayı gerekir; önce talep oluşturun' using errcode = '42501';
    end if;
    update public.order_status_requests set state = 'used' where id = v_request;
  end if;

  perform set_config('app.order_status_change', 'on', true);
  update public.orders set status = p_status where id = p_order_id;
  perform set_config('app.order_status_change', 'off', true);
end;
$$;
revoke execute on function public.set_order_status(uuid, public.order_status) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status) to authenticated;

create or replace function public.request_order_status_change(
  p_order_id uuid,
  p_to_status public.order_status,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.order_status;
  v_id uuid;
begin
  if not public.can_manage_order(p_order_id) then
    raise exception 'Bu sipariş için talep oluşturma yetkiniz yok' using errcode = '42501';
  end if;
  select status into v_current from public.orders where id = p_order_id;
  if v_current = 'pending' then
    raise exception 'Onay bekleyen siparişin durumu talep gerekmeden değiştirilebilir' using errcode = '22023';
  end if;
  if v_current = p_to_status then
    raise exception 'Sipariş zaten bu durumda' using errcode = '22023';
  end if;
  if coalesce(char_length(btrim(p_reason)), 0) < 3 then
    raise exception 'Lütfen değişiklik gerekçesini yazın' using errcode = '22023';
  end if;
  if exists (select 1 from public.order_status_requests where order_id = p_order_id and state in ('pending', 'approved')) then
    raise exception 'Bu sipariş için zaten açık bir talep var' using errcode = '22023';
  end if;
  insert into public.order_status_requests (order_id, requested_by, from_status, to_status, reason)
  values (p_order_id, auth.uid(), v_current, p_to_status, btrim(p_reason))
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.request_order_status_change(uuid, public.order_status, text) from public, anon;
grant execute on function public.request_order_status_change(uuid, public.order_status, text) to authenticated;

create or replace function public.decide_order_status_request(p_request_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yönetici yetkisi gerekir' using errcode = '42501';
  end if;
  update public.order_status_requests
     set state = case when p_approve then 'approved'::public.status_request_state else 'rejected'::public.status_request_state end,
         decided_by = auth.uid(),
         decided_at = now()
   where id = p_request_id and state = 'pending';
  if not found then
    raise exception 'Talep bulunamadı veya zaten karara bağlanmış' using errcode = '22023';
  end if;
end;
$$;
revoke execute on function public.decide_order_status_request(uuid, boolean) from public, anon;
grant execute on function public.decide_order_status_request(uuid, boolean) to authenticated;
