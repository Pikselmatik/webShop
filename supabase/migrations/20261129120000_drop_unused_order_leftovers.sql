-- Onay son adımdır (proje sahibinin kararı): kullanılmayan kalıntılar temizlenir.
-- * Sipariş durumundan "Kargoya verildi" (shipped) ve "Teslim edildi" (delivered) çıkarılır;
--   hiçbir akış bu durumlara geçirmiyordu. Varsa bu durumdaki siparişler "Onaylandı" sayılır.
-- * Hiçbir yerden çağrılmayan can_manage_order() ve is_approved_customer() kaldırılır.
-- * is_sales_rep() yerine doğrudan izin kontrol edilir (rol adı yerine izin kuralı) ve kaldırılır.
-- * Yönetim panelindeki "açık sipariş" yalnız karar bekleyenleri sayar (pending + awaiting_approval).

-- ---------------------------------------------------------------------------
-- Kullanılmayan yardımcı fonksiyonlar
-- ---------------------------------------------------------------------------
drop function if exists public.can_manage_order(uuid);
drop function if exists public.is_approved_customer();

create or replace function public.place_order_for_customer(p_customer_id uuid, p_items jsonb, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_order uuid;
begin
  if v_user is null then
    raise exception 'Sipariş vermek için giriş yapmalısınız' using errcode = '42501';
  end if;
  if not (public.has_permission('orders.place_for_customers') and public.is_my_customer(p_customer_id)) then
    raise exception 'Bu müşteri adına sipariş verme yetkiniz yok' using errcode = '42501';
  end if;
  v_order := public.create_order_internal(p_customer_id, v_user, p_items, p_note);
  perform set_config('app.order_status_change', 'on', true);
  update public.orders set status = 'confirmed' where id = v_order;
  perform set_config('app.order_status_change', 'off', true);
  return v_order;
end;
$$;


drop function if exists public.is_sales_rep();

-- ---------------------------------------------------------------------------
-- order_status: shipped / delivered kaldırılır (PostgreSQL enum değeri silemez; tip yeniden kurulur)
-- ---------------------------------------------------------------------------
-- (Migration API rolüyle çalışmaz; orders_guard_status bu güncellemeyi engellemez.)
update public.orders set status = 'confirmed' where status in ('shipped', 'delivered');

-- Eski tipi imzasında kullanan fonksiyonlar tipten önce kaldırılır, sonra yeni tiple kurulur.
drop function public.set_order_status(uuid, public.order_status);
drop function public.confirm_order_with_discounts(uuid, jsonb, numeric);

alter type public.order_status rename to order_status_old;
create type public.order_status as enum ('pending', 'awaiting_approval', 'confirmed', 'cancelled');
drop trigger orders_guard_status on public.orders;
alter table public.orders alter column status drop default;
alter table public.orders alter column status type public.order_status using status::text::public.order_status;
alter table public.orders alter column status set default 'pending';
drop type public.order_status_old;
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
  v_order public.orders%rowtype;
begin
  if not (public.has_permission('orders.update_status') and exists (
    select 1 from public.orders o where o.id = p_order_id and public.is_my_customer(o.user_id)
  )) then
    raise exception 'Bu siparişi onaylama yetkiniz yok' using errcode = '42501';
  end if;
  if p_status not in ('confirmed', 'cancelled') then
    raise exception 'Sipariş yalnız onaylanabilir veya iptal edilebilir' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.status <> 'pending' then
    raise exception 'Bu sipariş zaten sonuçlandı' using errcode = '22023';
  end if;

  if p_status = 'cancelled' then
    update public.products p set stock = p.stock + i.quantity
    from public.order_items i
    where i.order_id = p_order_id and i.product_id = p.id;
  end if;

  perform set_config('app.order_status_change', 'on', true);
  update public.orders set status = p_status where id = p_order_id;
  perform set_config('app.order_status_change', 'off', true);
end;
$$;
revoke execute on function public.set_order_status(uuid, public.order_status) from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status) to authenticated;

create or replace function public.confirm_order_with_discounts(
  p_order_id uuid,
  p_item_discounts jsonb default '{}'::jsonb,
  p_order_discount numeric default 0
)
returns public.order_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_limit numeric;
  v_item record;
  v_pct numeric;
  v_max_item numeric := 0;
  v_list_total numeric := 0;
  v_subtotal numeric := 0;
  v_total numeric;
  v_effective numeric := 0;
  v_status public.order_status;
begin
  if not (public.has_permission('orders.update_status') and exists (
    select 1 from public.orders o where o.id = p_order_id and public.is_my_customer(o.user_id)
  )) then
    raise exception 'Bu siparişi onaylama yetkiniz yok' using errcode = '42501';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.status <> 'pending' then
    raise exception 'Bu sipariş zaten sonuçlandı' using errcode = '22023';
  end if;
  p_order_discount := round(coalesce(p_order_discount, 0), 2);
  if p_order_discount < 0 or p_order_discount >= 100 then
    raise exception 'Fatura altı iskonto 0 ile 99,99 arasında olmalı' using errcode = '22023';
  end if;
  if p_item_discounts is null or jsonb_typeof(p_item_discounts) <> 'object' then
    p_item_discounts := '{}'::jsonb;
  end if;
  select max_discount_pct into v_limit from public.profiles where id = auth.uid();

  for v_item in select id, list_price, quantity from public.order_items where order_id = p_order_id for update loop
    v_pct := round(coalesce((p_item_discounts ->> v_item.id::text)::numeric, 0), 2);
    if v_pct < 0 or v_pct >= 100 then
      raise exception 'Ürün iskontosu 0 ile 99,99 arasında olmalı' using errcode = '22023';
    end if;
    v_max_item := greatest(v_max_item, v_pct);
    update public.order_items
      set discount_pct = v_pct,
          unit_price = round(v_item.list_price * (1 - v_pct / 100), 2),
          line_total = round(round(v_item.list_price * (1 - v_pct / 100), 2) * v_item.quantity, 2)
      where id = v_item.id;
    v_list_total := v_list_total + v_item.list_price * v_item.quantity;
  end loop;

  select coalesce(sum(line_total), 0) into v_subtotal from public.order_items where order_id = p_order_id;
  v_total := round(v_subtotal * (1 - p_order_discount / 100), 2);
  if v_list_total > 0 then
    v_effective := (1 - v_total / v_list_total) * 100;
  end if;

  -- Limit: her ürün iskontosu, fatura altı iskonto ve toplam etkin iskonto limiti aşmamalı.
  v_status := case
    when v_max_item > v_limit or p_order_discount > v_limit or v_effective > v_limit + 0.01 then 'awaiting_approval'
    else 'confirmed'
  end;

  perform set_config('app.order_status_change', 'on', true);
  update public.orders
    set discount_pct = p_order_discount, total = v_total, status = v_status,
        discount_by = case when v_max_item > 0 or p_order_discount > 0 then auth.uid() end
    where id = p_order_id;
  perform set_config('app.order_status_change', 'off', true);
  return v_status;
end;
$$;
revoke execute on function public.confirm_order_with_discounts(uuid, jsonb, numeric) from public, anon;
grant execute on function public.confirm_order_with_discounts(uuid, jsonb, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- Açık sipariş = karar bekleyen (onay son adım)
-- ---------------------------------------------------------------------------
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
  if not public.has_permission('reports.view') then
    raise exception 'Bu işlem için rapor izni gerekir' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'revenue_30d', coalesce((select sum(total) from public.orders
                              where status <> 'cancelled' and created_at >= now() - interval '30 days'), 0),
    'revenue_prev_30d', coalesce((select sum(total) from public.orders
                              where status <> 'cancelled'
                                and created_at >= now() - interval '60 days'
                                and created_at < now() - interval '30 days'), 0),
    'orders_30d', (select count(*) from public.orders where created_at >= now() - interval '30 days'),
    'open_orders', (select count(*) from public.orders where status in ('pending', 'awaiting_approval')),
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
