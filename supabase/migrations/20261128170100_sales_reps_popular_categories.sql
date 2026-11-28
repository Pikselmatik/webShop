-- Satış temsilcileri, müşteri atama, temsilci adına sipariş, popüler kategoriler ve yönetici istatistikleri.
--
-- Satış temsilcisi (role = 'sales_rep'):
--   * Yalnız kendisine atanmış müşterileri (profiles.sales_rep_id) görür.
--   * Fiyatları görür, atanmış müşterisi adına sipariş verir (place_order_for_customer).
--   * Kendi girdiği ve müşterilerinin siparişlerini görür; durum değiştiremez.
-- Popüler kategoriler: yöneticinin işaretledikleri (categories.is_featured) önce gelir,
-- kalan yer son 90 günün satış adedine göre doldurulur.

-- ---------------------------------------------------------------------------
-- Şema
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column sales_rep_id uuid references public.profiles (id) on delete set null;
create index profiles_sales_rep_id_idx on public.profiles (sales_rep_id);
create index profiles_role_idx on public.profiles (role, created_at desc);

alter table public.categories
  add column is_featured boolean not null default false;

alter table public.orders
  add column created_by uuid references public.profiles (id) on delete set null;
-- Mevcut siparişleri müşterinin kendisi vermiştir.
update public.orders set created_by = user_id where created_by is null;
create index orders_created_by_idx on public.orders (created_by, created_at desc);
create index orders_created_at_idx on public.orders (created_at desc);

-- ---------------------------------------------------------------------------
-- Yardımcılar (RLS içinde özyinelemeyi önlemek için security definer)
-- ---------------------------------------------------------------------------
create or replace function public.is_sales_rep()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'sales_rep'
  );
$$;

-- Verilen müşteri, oturumdaki satış temsilcisine atanmış mı?
create or replace function public.is_my_customer(p_customer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_customer_id and p.sales_rep_id = (select auth.uid())
  );
$$;

revoke execute on function public.is_sales_rep() from public, anon;
revoke execute on function public.is_my_customer(uuid) from public, anon;
grant execute on function public.is_sales_rep() to authenticated;
grant execute on function public.is_my_customer(uuid) to authenticated;

-- Fiyat görme: onaylı müşteri, yönetici veya satış temsilcisi.
create or replace function public.is_approved_customer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and (p.approval_status = 'approved' or p.role in ('admin', 'sales_rep'))
  );
$$;

-- ---------------------------------------------------------------------------
-- Profil kuralları
-- ---------------------------------------------------------------------------
-- Ayrıcalıklı alanlara (rol, plan, onay, temsilci ataması) yalnız yönetici dokunabilir.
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
      or new.sales_rep_id is distinct from old.sales_rep_id
      or new.id is distinct from old.id)
     and current_user in ('authenticated', 'anon')
     and not public.is_admin() then
    raise exception 'Bu alanları değiştirme yetkiniz yok' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Müşteriye yalnız satış temsilcisi atanabilir. Personel (yönetici / temsilci) yapılan
-- kullanıcının kendi temsilci ataması otomatik kalkar.
create or replace function public.validate_profile_sales_rep()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role <> 'customer' then
    new.sales_rep_id := null;
  end if;
  if new.sales_rep_id is not null then
    if new.sales_rep_id = new.id then
      raise exception 'Kullanıcı kendisine temsilci olarak atanamaz' using errcode = '22023';
    end if;
    if not exists (select 1 from public.profiles r where r.id = new.sales_rep_id and r.role = 'sales_rep') then
      raise exception 'Atanan kişi satış temsilcisi değil' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_validate_sales_rep
  before insert or update of sales_rep_id, role on public.profiles
  for each row execute function public.validate_profile_sales_rep();

create or replace function public.release_customers_of_former_rep()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Temsilcilikten çıkan kişinin müşterileri temsilcisiz kalır.
  if old.role = 'sales_rep' and new.role <> 'sales_rep' then
    update public.profiles set sales_rep_id = null where sales_rep_id = new.id;
  end if;
  return null;
end;
$$;

create trigger profiles_release_customers_of_former_rep
  after update of role on public.profiles
  for each row execute function public.release_customers_of_former_rep();

-- ---------------------------------------------------------------------------
-- RLS: satış temsilcisi görünürlüğü
-- ---------------------------------------------------------------------------
create policy "profiles: temsilci kendi müşterilerini görür"
  on public.profiles for select to authenticated
  using (sales_rep_id = (select auth.uid()));

create policy "orders: temsilci kendi ve müşteri siparişlerini görür"
  on public.orders for select to authenticated
  using (created_by = (select auth.uid()) or (select public.is_my_customer(user_id)));

create policy "order_items: temsilci ilgili kalemleri görür"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (o.created_by = (select auth.uid()) or (select public.is_my_customer(o.user_id)))
    )
  );

-- ---------------------------------------------------------------------------
-- Sipariş oluşturma
-- ---------------------------------------------------------------------------
-- Ortak iç fonksiyon: istemciler doğrudan çağıramaz (yetki aşağıda kaldırılır).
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

  if v_profile.approval_status <> 'approved' and v_profile.role not in ('admin', 'sales_rep') then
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

-- Müşteri kendi adına sipariş verir (davranış öncekiyle aynı).
create or replace function public.place_order(p_items jsonb, p_note text default null)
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
  return public.create_order_internal(v_user, v_user, p_items, p_note);
end;
$$;

revoke execute on function public.place_order(jsonb, text) from public, anon;
grant execute on function public.place_order(jsonb, text) to authenticated;

-- Satış temsilcisi atanmış müşterisi adına (veya yönetici herhangi bir müşteri adına) sipariş verir.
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
  if not (public.is_admin() or (public.is_sales_rep() and public.is_my_customer(p_customer_id))) then
    raise exception 'Bu müşteri adına sipariş verme yetkiniz yok' using errcode = '42501';
  end if;
  return public.create_order_internal(p_customer_id, v_user, p_items, p_note);
end;
$$;

revoke execute on function public.place_order_for_customer(uuid, jsonb, text) from public, anon;
grant execute on function public.place_order_for_customer(uuid, jsonb, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Popüler kategoriler (herkese açık; satış rakamları dışarı verilmez)
-- ---------------------------------------------------------------------------
create or replace function public.popular_categories(p_limit integer default 5)
returns setof public.categories
language sql
stable
security definer
set search_path = ''
as $$
  with sales as (
    select p.category_id, sum(oi.quantity) as units
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    join public.products p on p.id = oi.product_id
    where o.status <> 'cancelled' and o.created_at >= now() - interval '90 days'
    group by p.category_id
  )
  select c.*
  from public.categories c
  left join sales s on s.category_id = c.id
  order by c.is_featured desc, coalesce(s.units, 0) desc, c.sort_order asc, c.name asc
  limit least(greatest(coalesce(p_limit, 5), 1), 20);
$$;

grant execute on function public.popular_categories(integer) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Yönetici istatistikleri
-- ---------------------------------------------------------------------------
create or replace function public.admin_category_stats()
returns table (
  category_id uuid,
  units_sold bigint,
  revenue numeric,
  order_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yönetici yetkisi gerekir' using errcode = '42501';
  end if;
  -- Son 90 gün, iptal edilenler hariç.
  return query
    with sales as (
      select p.category_id,
             sum(oi.quantity)::bigint as units,
             sum(oi.line_total)::numeric as revenue,
             count(distinct o.id)::bigint as orders
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
      join public.products p on p.id = oi.product_id
      where o.status <> 'cancelled' and o.created_at >= now() - interval '90 days'
      group by p.category_id
    )
    select c.id, coalesce(s.units, 0)::bigint, coalesce(s.revenue, 0)::numeric, coalesce(s.orders, 0)::bigint
    from public.categories c
    left join sales s on s.category_id = c.id;
end;
$$;

revoke execute on function public.admin_category_stats() from public, anon;
grant execute on function public.admin_category_stats() to authenticated;

-- Genel bakış paneli: tek çağrıda özet rakamlar (JSON).
create or replace function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Bu işlem için yönetici yetkisi gerekir' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'revenue_30d', coalesce((select sum(total) from public.orders
                              where status <> 'cancelled' and created_at >= now() - interval '30 days'), 0),
    'revenue_prev_30d', coalesce((select sum(total) from public.orders
                              where status <> 'cancelled'
                                and created_at >= now() - interval '60 days'
                                and created_at < now() - interval '30 days'), 0),
    'orders_30d', (select count(*) from public.orders where created_at >= now() - interval '30 days'),
    'open_orders', (select count(*) from public.orders where status in ('pending', 'confirmed', 'shipped')),
    'pending_orders', (select count(*) from public.orders where status = 'pending'),
    'pending_approvals', (select count(*) from public.profiles where role = 'customer' and approval_status = 'pending'),
    'customers', (select count(*) from public.profiles where role = 'customer'),
    'sales_reps', (select count(*) from public.profiles where role = 'sales_rep'),
    'low_stock', (select count(*) from public.products where is_active and stock < 20),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('day', d.day, 'revenue', d.revenue, 'orders', d.orders) order by d.day)
      from (
        select g.day::date as day,
               coalesce(sum(o.total) filter (where o.status <> 'cancelled'), 0) as revenue,
               count(o.id) as orders
        from generate_series((now() - interval '29 days')::date, now()::date, interval '1 day') g(day)
        left join public.orders o on o.created_at::date = g.day::date
        group by g.day
      ) d
    ), '[]'::jsonb),
    'top_products', coalesce((
      select jsonb_agg(t) from (
        select oi.product_id, max(oi.product_name) as name, sum(oi.quantity) as units, sum(oi.line_total) as revenue
        from public.order_items oi
        join public.orders o on o.id = oi.order_id
        where o.status <> 'cancelled' and o.created_at >= now() - interval '30 days'
        group by oi.product_id
        order by sum(oi.line_total) desc
        limit 5
      ) t
    ), '[]'::jsonb),
    'reps', coalesce((
      select jsonb_agg(r order by r.revenue desc) from (
        select p.id, p.full_name,
               (select count(*) from public.profiles c where c.sales_rep_id = p.id) as customers,
               coalesce(sum(o.total) filter (where o.status <> 'cancelled'), 0) as revenue,
               count(o.id) as orders
        from public.profiles p
        left join public.orders o on o.created_by = p.id and o.created_at >= now() - interval '30 days'
        where p.role = 'sales_rep'
        group by p.id, p.full_name
      ) r
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke execute on function public.admin_dashboard() from public, anon;
grant execute on function public.admin_dashboard() to authenticated;
