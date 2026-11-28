-- Sadeleştirilmiş sipariş akışı (proje sahibinin isteği):
-- * Müşterinin verdiği sipariş "Onay bekliyor" başlar ve müşterinin satış temsilcisinin ekranına düşer.
--   Temsilci yalnız onaylar veya iptal eder; karar kesindir (sonradan değiştirilmez).
-- * Temsilcinin müşteri adına aldığı sipariş doğrudan "Onaylandı" olur; onay adımı yoktur.
-- * Durum değişikliği talebi / yönetici onayı akışı tamamen kaldırıldı.
-- * İptal edilen siparişin ürünleri stoğa geri döner.

-- ---------------------------------------------------------------------------
-- Talep akışını kaldır
-- ---------------------------------------------------------------------------
drop function if exists public.request_order_status_change(uuid, public.order_status, text);
drop function if exists public.decide_order_status_request(uuid, boolean);
drop table if exists public.order_status_requests;
drop type if exists public.status_request_state;
delete from public.role_permissions where permission_key = 'orders.approve_status_changes';
delete from public.permissions where key = 'orders.approve_status_changes';

-- ---------------------------------------------------------------------------
-- Temsilcinin aldığı sipariş doğrudan onaylı
-- ---------------------------------------------------------------------------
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
  if not (public.is_sales_rep() and public.is_my_customer(p_customer_id)) then
    raise exception 'Bu müşteri adına sipariş verme yetkiniz yok' using errcode = '42501';
  end if;
  v_order := public.create_order_internal(p_customer_id, v_user, p_items, p_note);
  perform set_config('app.order_status_change', 'on', true);
  update public.orders set status = 'confirmed' where id = v_order;
  perform set_config('app.order_status_change', 'off', true);
  return v_order;
end;
$$;

-- Daha önce temsilcinin girip bekleyen siparişleri onaylı sayılır.
update public.orders set status = 'confirmed' where status = 'pending' and created_by is distinct from user_id;

-- ---------------------------------------------------------------------------
-- Temsilci yalnız müşterisinin bekleyen siparişini onaylar / iptal eder
-- ---------------------------------------------------------------------------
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

-- ---------------------------------------------------------------------------
-- Bildirimler: bekleyen üye ve temsilcinin onayındaki müşteri siparişleri
-- ---------------------------------------------------------------------------
create or replace function public.my_notifications()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'pending_members', case when public.has_permission('members.approve')
      then (select count(*) from public.profiles where approval_status = 'pending') else 0 end,
    'pending_orders', case when public.has_permission('orders.update_status')
      then (select count(*) from public.orders o where o.status = 'pending' and public.is_my_customer(o.user_id))
      else 0 end
  );
$$;
revoke execute on function public.my_notifications() from public, anon;
grant execute on function public.my_notifications() to authenticated;

update public.permissions
set description = 'Atanmış müşterilerinin bekleyen siparişlerini onaylar veya iptal eder.'
where key = 'orders.update_status';
