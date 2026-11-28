-- İzin tabanlı rol sistemi (proje sahibinin kararı, 2026-11-28).
--
-- * roles: Müşteri / Satış temsilcisi / Yönetici sistem rolleri + yöneticinin oluşturduğu roller.
-- * permissions: sistem izinleri (veritabanı kurallarında kullanılır) + yöneticinin oluşturduğu izinler.
-- * role_permissions: hangi rol hangi izne sahip.
-- * profiles.role artık roles.key'e bağlı metin. "admin" rolü silinemez ve her izne sahiptir.
-- * Onaylanmamış (approval_status <> 'approved') kullanıcının hiçbir izni yoktur.
-- * Rol / izin yönetimi ve "admin" rolünün atanması yalnız yöneticidedir (yetki yükseltmeyi önler).

-- ---------------------------------------------------------------------------
-- Tablolar
-- ---------------------------------------------------------------------------
create table public.roles (
  key text primary key check (key ~ '^[a-z][a-z0-9_-]{1,39}$'),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  description text not null default '',
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.permissions (
  key text primary key check (key ~ '^[a-z][a-z0-9_.-]{1,59}$'),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  description text not null default '',
  category text not null default 'Özel',
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.role_permissions (
  role_key text not null references public.roles (key) on update cascade on delete cascade,
  permission_key text not null references public.permissions (key) on update cascade on delete cascade,
  primary key (role_key, permission_key)
);

insert into public.roles (key, name, description, is_system) values
  ('customer', 'Müşteri', 'Kayıt olan işletmeler. Onaydan sonra fiyatları görür ve kendi adına sipariş verir.', true),
  ('sales_rep', 'Satış temsilcisi', 'Sahada müşteri noktalarını gezer; atanmış müşterileri adına sipariş alır ve durumlarını günceller.', true),
  ('admin', 'Yönetici', 'Her şeye yetkili. Bu rol silinemez ve izinleri değiştirilemez.', true);

insert into public.permissions (key, name, description, category, is_system) values
  ('prices.view', 'Fiyatları görme', 'Ürün fiyatlarını görebilir.', 'Katalog', true),
  ('catalog.manage', 'Katalog yönetimi', 'Ürün, fiyat, stok, kategori ve görselleri ekler / düzenler.', 'Katalog', true),
  ('orders.place_own', 'Kendi adına sipariş', 'Kendi hesabı adına sipariş verebilir (müşteri hesabı).', 'Siparişler', true),
  ('orders.place_for_customers', 'Müşteri adına sipariş', 'Kendisine atanmış müşteriler adına sipariş verebilir.', 'Siparişler', true),
  ('orders.view_assigned', 'Atanmış müşterileri görme', 'Kendisine atanmış müşterileri ve siparişlerini görür.', 'Siparişler', true),
  ('orders.update_status', 'Sipariş durumunu güncelleme', 'Kendi girdiği veya müşterilerinin sipariş durumunu günceller.', 'Siparişler', true),
  ('orders.view_all', 'Tüm siparişleri görme', 'Sistemdeki tüm siparişleri görür.', 'Siparişler', true),
  ('orders.approve_status_changes', 'Durum değişikliği onayı', 'Daha önce işaretlenmiş siparişlerde durum değişikliği taleplerini onaylar / reddeder.', 'Siparişler', true),
  ('members.view', 'Üyeleri görme', 'Tüm üyeleri ve bilgilerini görür.', 'Üyeler', true),
  ('members.approve', 'Üyelik onayı', 'Yeni müşteri üyeliklerini onaylar / reddeder.', 'Üyeler', true),
  ('members.manage', 'Üye yönetimi', 'Personel hesabı oluşturur, rol değiştirir (yönetici hariç), temsilci atar.', 'Üyeler', true),
  ('reports.view', 'Raporlar', 'Yönetim paneli özetini ve satış istatistiklerini görür.', 'Raporlar', true);

insert into public.role_permissions (role_key, permission_key) values
  ('customer', 'prices.view'),
  ('customer', 'orders.place_own'),
  ('sales_rep', 'prices.view'),
  ('sales_rep', 'orders.place_for_customers'),
  ('sales_rep', 'orders.view_assigned'),
  ('sales_rep', 'orders.update_status');

-- ---------------------------------------------------------------------------
-- profiles.role: enum → roles.key (metin)
-- ---------------------------------------------------------------------------
-- Sütun tipini değiştirmek için role sütununa bağlı tetikleyiciler geçici olarak kaldırılır.
drop trigger profiles_validate_sales_rep on public.profiles;
drop trigger profiles_release_customers_of_former_rep on public.profiles;
alter table public.profiles alter column role drop default;
alter table public.profiles alter column role type text using role::text;
alter table public.profiles alter column role set default 'customer';
alter table public.profiles
  add constraint profiles_role_fkey foreign key (role) references public.roles (key) on update cascade on delete restrict;
drop type public.user_role;

create trigger profiles_validate_sales_rep
  before insert or update of sales_rep_id, role on public.profiles
  for each row execute function public.validate_profile_sales_rep();
create trigger profiles_release_customers_of_former_rep
  after update of role on public.profiles
  for each row execute function public.release_customers_of_former_rep();

-- ---------------------------------------------------------------------------
-- İzin yardımcıları
-- ---------------------------------------------------------------------------
create or replace function public.role_has_permission(p_role text, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_role = 'admin' or exists (
    select 1 from public.role_permissions rp where rp.role_key = p_role and rp.permission_key = p_permission
  );
$$;

create or replace function public.user_has_permission(p_user uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user
      and p.approval_status = 'approved'
      and public.role_has_permission(p.role, p_permission)
  );
$$;

create or replace function public.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.user_has_permission((select auth.uid()), p_permission);
$$;

-- Oturumdaki kullanıcının izin listesi (arayüz için)
create or replace function public.my_permissions()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(pm.key order by pm.key), '{}')
  from public.permissions pm
  where public.has_permission(pm.key);
$$;

revoke execute on function public.role_has_permission(text, text) from public, anon;
revoke execute on function public.user_has_permission(uuid, text) from public, anon;
grant execute on function public.role_has_permission(text, text) to authenticated;
grant execute on function public.user_has_permission(uuid, text) to authenticated;
grant execute on function public.has_permission(text) to anon, authenticated;
revoke execute on function public.my_permissions() from public, anon;
grant execute on function public.my_permissions() to authenticated;

-- Eski yardımcılar izinlere bağlanır (adlar korunur; politika ve fonksiyonlar çalışmaya devam eder).
create or replace function public.is_approved_customer()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.has_permission('prices.view'); $$;

create or replace function public.is_sales_rep()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.has_permission('orders.place_for_customers'); $$;

create or replace function public.is_my_customer(p_customer_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.has_permission('orders.view_assigned') and exists (
    select 1 from public.profiles p where p.id = p_customer_id and p.sales_rep_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- Rol / izin tabloları RLS
-- ---------------------------------------------------------------------------
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
revoke all on public.roles, public.permissions, public.role_permissions from anon, authenticated;
grant select on public.roles, public.permissions, public.role_permissions to authenticated;
grant insert, update, delete on public.roles, public.permissions, public.role_permissions to authenticated;

create policy "roles: giriş yapan görür" on public.roles for select to authenticated using (true);
create policy "roles: yönetici ekler" on public.roles for insert to authenticated
  with check ((select public.is_admin()) and not is_system);
create policy "roles: yönetici günceller" on public.roles for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "roles: yönetici siler" on public.roles for delete to authenticated
  using ((select public.is_admin()) and not is_system);

create policy "permissions: giriş yapan görür" on public.permissions for select to authenticated using (true);
create policy "permissions: yönetici ekler" on public.permissions for insert to authenticated
  with check ((select public.is_admin()) and not is_system);
create policy "permissions: yönetici günceller" on public.permissions for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "permissions: yönetici siler" on public.permissions for delete to authenticated
  using ((select public.is_admin()) and not is_system);

create policy "role_permissions: giriş yapan görür" on public.role_permissions for select to authenticated using (true);
create policy "role_permissions: yönetici ekler" on public.role_permissions for insert to authenticated
  with check ((select public.is_admin()) and role_key <> 'admin');
create policy "role_permissions: yönetici siler" on public.role_permissions for delete to authenticated
  using ((select public.is_admin()) and role_key <> 'admin');

-- Sistem rol / izinlerinin anahtarı ve sistem bayrağı değiştirilemez.
create or replace function public.guard_system_rows()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.is_system and (new.key is distinct from old.key or new.is_system is distinct from old.is_system) then
    raise exception 'Sistem kayıtlarının anahtarı değiştirilemez' using errcode = '42501';
  end if;
  if not old.is_system and new.is_system then
    raise exception 'Kayıt sistem kaydına çevrilemez' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_system_rows() from public, anon, authenticated;
create trigger roles_guard_system before update on public.roles for each row execute function public.guard_system_rows();
create trigger permissions_guard_system before update on public.permissions for each row execute function public.guard_system_rows();

-- ---------------------------------------------------------------------------
-- Profil kuralları
-- ---------------------------------------------------------------------------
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
  -- "admin" rolünü yalnız yönetici verebilir / alabilir.
  if new.role is distinct from old.role and (new.role = 'admin' or old.role = 'admin') and not public.is_admin() then
    raise exception 'Yönetici rolünü yalnız yönetici atayabilir' using errcode = '42501';
  end if;
  if (new.role is distinct from old.role
      or new.plan_tier is distinct from old.plan_tier
      or new.subscription_status is distinct from old.subscription_status
      or new.sales_rep_id is distinct from old.sales_rep_id)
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

-- Temsilci ataması: hedef "kendi adına sipariş veren" (müşteri) hesap, atanan kişi "müşteri adına sipariş veren" rol.
create or replace function public.validate_profile_sales_rep()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.role_has_permission(new.role, 'orders.place_own') or new.role = 'admin' then
    new.sales_rep_id := null;
  end if;
  if new.sales_rep_id is not null then
    if new.sales_rep_id = new.id then
      raise exception 'Kullanıcı kendisine temsilci olarak atanamaz' using errcode = '22023';
    end if;
    if not exists (
      select 1 from public.profiles r
      where r.id = new.sales_rep_id and r.role <> 'admin' and public.role_has_permission(r.role, 'orders.place_for_customers')
    ) then
      raise exception 'Atanan kişi satış temsilcisi değil' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.release_customers_of_former_rep()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.role_has_permission(old.role, 'orders.place_for_customers')
     and not (new.role <> 'admin' and public.role_has_permission(new.role, 'orders.place_for_customers')) then
    update public.profiles set sales_rep_id = null where sales_rep_id = new.id;
  end if;
  return null;
end;
$$;

-- Rolün izinlerinden "müşteri adına sipariş" kaldırılırsa o roldeki temsilcilerin müşterileri boşa düşer.
create or replace function public.release_customers_on_permission_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.permission_key = 'orders.place_for_customers' then
    update public.profiles c set sales_rep_id = null
    from public.profiles r
    where c.sales_rep_id = r.id and r.role = old.role_key;
  end if;
  return null;
end;
$$;
revoke execute on function public.release_customers_on_permission_removal() from public, anon, authenticated;
create trigger role_permissions_release_customers after delete on public.role_permissions
  for each row execute function public.release_customers_on_permission_removal();

drop policy "profiles: kendi profilini veya admin hepsini görür" on public.profiles;
drop policy "profiles: temsilci kendi müşterilerini görür" on public.profiles;
drop policy "profiles: kendi profilini veya admin hepsini günceller" on public.profiles;
drop policy "profiles: admin siler" on public.profiles;
create policy "profiles: kendisi, üye görme izni olan ve temsilcisi görür" on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.has_permission('members.view'))
    or (sales_rep_id = (select auth.uid()) and (select public.has_permission('orders.view_assigned')))
  );
create policy "profiles: kendisi veya üye yöneticisi günceller" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.has_permission('members.manage')))
  with check (id = (select auth.uid()) or (select public.has_permission('members.manage')));
create policy "profiles: yönetici siler" on public.profiles for delete to authenticated
  using ((select public.is_admin()));

create or replace function public.set_customer_approval(p_user_id uuid, p_status public.approval_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('members.approve') then
    raise exception 'Bu işlem için üyelik onayı izni gerekir' using errcode = '42501';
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

-- ---------------------------------------------------------------------------
-- Katalog
-- ---------------------------------------------------------------------------
drop policy "categories: admin ekler" on public.categories;
drop policy "categories: admin günceller" on public.categories;
drop policy "categories: admin siler" on public.categories;
create policy "categories: katalog yöneticisi ekler" on public.categories for insert to authenticated
  with check ((select public.has_permission('catalog.manage')));
create policy "categories: katalog yöneticisi günceller" on public.categories for update to authenticated
  using ((select public.has_permission('catalog.manage'))) with check ((select public.has_permission('catalog.manage')));
create policy "categories: katalog yöneticisi siler" on public.categories for delete to authenticated
  using ((select public.has_permission('catalog.manage')));

drop policy "products: herkes aktif ürünleri, admin hepsini görür" on public.products;
drop policy "products: admin ekler" on public.products;
drop policy "products: admin günceller" on public.products;
drop policy "products: admin siler" on public.products;
create policy "products: herkes aktif ürünleri, katalog yöneticisi hepsini görür" on public.products
  for select to anon, authenticated using (is_active or (select public.has_permission('catalog.manage')));
create policy "products: katalog yöneticisi ekler" on public.products for insert to authenticated
  with check ((select public.has_permission('catalog.manage')));
create policy "products: katalog yöneticisi günceller" on public.products for update to authenticated
  using ((select public.has_permission('catalog.manage'))) with check ((select public.has_permission('catalog.manage')));
create policy "products: katalog yöneticisi siler" on public.products for delete to authenticated
  using ((select public.has_permission('catalog.manage')));

drop policy "product_prices: onaylı müşteri ve admin görür" on public.product_prices;
drop policy "product_prices: admin ekler" on public.product_prices;
drop policy "product_prices: admin günceller" on public.product_prices;
drop policy "product_prices: admin siler" on public.product_prices;
create policy "product_prices: fiyat görme veya katalog izni olan görür" on public.product_prices for select to authenticated
  using ((select public.has_permission('prices.view')) or (select public.has_permission('catalog.manage')));
create policy "product_prices: katalog yöneticisi ekler" on public.product_prices for insert to authenticated
  with check ((select public.has_permission('catalog.manage')));
create policy "product_prices: katalog yöneticisi günceller" on public.product_prices for update to authenticated
  using ((select public.has_permission('catalog.manage'))) with check ((select public.has_permission('catalog.manage')));
create policy "product_prices: katalog yöneticisi siler" on public.product_prices for delete to authenticated
  using ((select public.has_permission('catalog.manage')));

-- ---------------------------------------------------------------------------
-- Siparişler
-- ---------------------------------------------------------------------------
drop policy "orders: sahibi veya admin görür" on public.orders;
drop policy "orders: temsilci kendi ve müşteri siparişlerini görür" on public.orders;
drop policy "orders: admin günceller" on public.orders;
create policy "orders: sahibi, temsilcisi veya tüm siparişleri gören görür" on public.orders for select to authenticated
  using (
    user_id = (select auth.uid())
    or created_by = (select auth.uid())
    or (select public.has_permission('orders.view_all'))
    or (select public.is_my_customer(user_id))
  );
create policy "orders: tüm siparişleri gören günceller" on public.orders for update to authenticated
  using ((select public.has_permission('orders.view_all'))) with check ((select public.has_permission('orders.view_all')));

drop policy "order_items: sipariş sahibi veya admin görür" on public.order_items;
drop policy "order_items: temsilci ilgili kalemleri görür" on public.order_items;
create policy "order_items: siparişi görebilen görür" on public.order_items for select to authenticated
  using (
    (select public.has_permission('orders.view_all'))
    or exists (
      select 1 from public.orders o
      where o.id = order_id
        and (o.user_id = (select auth.uid()) or o.created_by = (select auth.uid()) or (select public.is_my_customer(o.user_id)))
    )
  );

-- Sipariş yalnız "kendi adına sipariş" iznine sahip (onaylı) hesap adına verilir.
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
  if v_profile.role = 'admin' or not public.role_has_permission(v_profile.role, 'orders.place_own') then
    raise exception 'Sipariş yalnız müşteri hesapları adına verilebilir' using errcode = '42501';
  end if;
  if v_profile.approval_status <> 'approved' then
    raise exception 'Hesap yönetici onayı bekliyor; onaylandıktan sonra sipariş verilebilir' using errcode = '42501';
  end if;
  if btrim(v_profile.full_name) = '' or btrim(v_profile.phone) = '' or btrim(v_profile.address) = '' or btrim(v_profile.country) = '' then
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
      select * into v_product from public.products where id = v_item.product_id and is_active for update;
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

create or replace function public.can_manage_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.has_permission('orders.update_status') and exists (
    select 1 from public.orders o
    where o.id = p_order_id and (o.created_by = (select auth.uid()) or public.is_my_customer(o.user_id))
  );
$$;

create or replace function public.decide_order_status_request(p_request_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('orders.approve_status_changes') then
    raise exception 'Bu işlem için durum değişikliği onay izni gerekir' using errcode = '42501';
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

drop policy "order_status_requests: yönetici ve talep eden görür" on public.order_status_requests;
create policy "order_status_requests: onay izni olan ve talep eden görür" on public.order_status_requests for select to authenticated
  using ((select public.has_permission('orders.approve_status_changes')) or requested_by = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Raporlar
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
  if not public.has_permission('reports.view') then
    raise exception 'Bu işlem için rapor izni gerekir' using errcode = '42501';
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


-- Bildirim sayıları: kullanıcının izinlerine göre bekleyen işler.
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
    'pending_status_requests', case when public.has_permission('orders.approve_status_changes')
      then (select count(*) from public.order_status_requests where state = 'pending') else 0 end,
    'pending_orders', case when public.has_permission('orders.update_status')
      then (select count(*) from public.orders o
            where o.status = 'pending' and (o.created_by = (select auth.uid()) or public.is_my_customer(o.user_id)))
      else 0 end
  );
$$;
revoke execute on function public.my_notifications() from public, anon;
grant execute on function public.my_notifications() to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: ürün görselleri katalog iznine bağlanır (yalnız Supabase'de)
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'storage şeması yok (yerel test); atlandı';
    return;
  end if;
  execute 'drop policy if exists "product-images: yönetici yükler" on storage.objects';
  execute 'drop policy if exists "product-images: yönetici günceller" on storage.objects';
  execute 'drop policy if exists "product-images: yönetici siler" on storage.objects';
  execute $p$create policy "product-images: katalog yöneticisi yükler" on storage.objects
    for insert to authenticated with check (bucket_id = 'product-images' and (select public.has_permission('catalog.manage')))$p$;
  execute $p$create policy "product-images: katalog yöneticisi günceller" on storage.objects
    for update to authenticated using (bucket_id = 'product-images' and (select public.has_permission('catalog.manage')))
    with check (bucket_id = 'product-images' and (select public.has_permission('catalog.manage')))$p$;
  execute $p$create policy "product-images: katalog yöneticisi siler" on storage.objects
    for delete to authenticated using (bucket_id = 'product-images' and (select public.has_permission('catalog.manage')))$p$;
end $$;
