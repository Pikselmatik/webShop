-- Satış temsilcisi iskontosu (proje sahibinin isteği):
-- * Yönetici her temsilci için azami iskonto oranı tanımlar (profiles.max_discount_pct, ör. %5).
-- * Temsilci müşterinin bekleyen siparişini onaylarken ürün bazında ve/veya fatura altı iskonto uygular.
-- * Limit içindeyse sipariş "Onaylandı" olur; limit aşılırsa "Yönetici onayında" bekler. Yönetici
--   onaylarsa "Onaylandı", reddederse iskontolar sıfırlanıp sipariş yeniden temsilcinin onayına düşer.


alter table public.profiles
  add column max_discount_pct numeric(5, 2) not null default 0
    check (max_discount_pct >= 0 and max_discount_pct < 100);

alter table public.order_items
  add column list_price numeric(12, 2),
  add column discount_pct numeric(5, 2) not null default 0 check (discount_pct >= 0 and discount_pct < 100);
update public.order_items set list_price = unit_price where list_price is null;
alter table public.order_items alter column list_price set not null;

alter table public.orders
  add column discount_pct numeric(5, 2) not null default 0 check (discount_pct >= 0 and discount_pct < 100),
  add column discount_by uuid references public.profiles (id) on delete set null;

insert into public.permissions (key, name, description, category, is_system) values
  ('orders.approve_discounts', 'İskonto onayı', 'Temsilcinin limitini aşan iskontolu siparişleri onaylar / reddeder.', 'Siparişler', true)
on conflict (key) do nothing;

-- Yeni sipariş kalemlerinde liste fiyatı = birim fiyat.
create or replace function public.order_items_default_list_price()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.list_price := coalesce(new.list_price, new.unit_price);
  return new;
end;
$$;
revoke execute on function public.order_items_default_list_price() from public, anon, authenticated;
create trigger order_items_default_list_price
  before insert on public.order_items
  for each row execute function public.order_items_default_list_price();

-- İskonto limiti yalnız üye yöneticisi tarafından değiştirilir.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if new.id is distinct from old.id then
    raise exception 'Bu alanları değiştirme yetkiniz yok' using errcode = '42501';
  end if;
  if new.role is distinct from old.role and (new.role = 'customer' or old.role = 'customer') then
    raise exception 'Müşteri hesabının rolü değiştirilemez; personel de müşteri yapılamaz' using errcode = '42501';
  end if;
  if new.role is distinct from old.role and (new.role = 'admin' or old.role = 'admin') and not public.is_admin() then
    raise exception 'Yönetici rolünü yalnız yönetici atayabilir' using errcode = '42501';
  end if;
  if (new.role is distinct from old.role
      or new.sales_rep_id is distinct from old.sales_rep_id
      or new.account_code is distinct from old.account_code
      or new.max_discount_pct is distinct from old.max_discount_pct)
     and not public.has_permission('members.manage') then
    raise exception 'Bu alanları değiştirme yetkiniz yok' using errcode = '42501';
  end if;
  if (new.approval_status is distinct from old.approval_status
      or new.approved_at is distinct from old.approved_at
      or new.approved_by is distinct from old.approved_by)
     and not (public.has_permission('members.approve') or public.has_permission('members.manage')) then
    raise exception 'Bu alanları değiştirme yetkiniz yok' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Temsilci: iskontolarla onayla (limit aşılırsa yönetici onayına gider)
-- p_item_discounts: { "<order_item_id>": 3.5, ... } (yüzde); boş / eksik kalem = %0
-- ---------------------------------------------------------------------------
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
-- Yönetici: limit aşan iskontoyu onaylar / reddeder
-- ---------------------------------------------------------------------------
create or replace function public.decide_discount_approval(p_order_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.order_status;
begin
  if not public.has_permission('orders.approve_discounts') then
    raise exception 'İskonto onaylama yetkiniz yok' using errcode = '42501';
  end if;
  select status into v_status from public.orders where id = p_order_id for update;
  if v_status is distinct from 'awaiting_approval' then
    raise exception 'Bu sipariş yönetici onayında değil' using errcode = '22023';
  end if;

  perform set_config('app.order_status_change', 'on', true);
  if p_approve then
    update public.orders set status = 'confirmed' where id = p_order_id;
  else
    -- Red: iskontolar sıfırlanır, sipariş yeniden temsilcinin onayına düşer.
    update public.order_items
      set discount_pct = 0, unit_price = list_price, line_total = round(list_price * quantity, 2)
      where order_id = p_order_id;
    update public.orders
      set status = 'pending', discount_pct = 0, discount_by = null,
          total = (select coalesce(sum(line_total), 0) from public.order_items where order_id = p_order_id)
      where id = p_order_id;
  end if;
  perform set_config('app.order_status_change', 'off', true);
end;
$$;
revoke execute on function public.decide_discount_approval(uuid, boolean) from public, anon;
grant execute on function public.decide_discount_approval(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Bildirimler: + yönetici onayındaki iskontolu siparişler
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
      else 0 end,
    'pending_discount_approvals', case when public.has_permission('orders.approve_discounts')
      then (select count(*) from public.orders where status = 'awaiting_approval') else 0 end
  );
$$;
revoke execute on function public.my_notifications() from public, anon;
grant execute on function public.my_notifications() to authenticated;
