-- webShop başlangıç şeması
-- Kurallar (structure.md):
--   * Herkes ürün/kategori bilgilerini görebilir, fiyatları göremez.
--   * Fiyatları yalnızca giriş yapmış kullanıcılar görür ve sipariş verebilir.
--   * Yönetici (admin) her şeyi yapabilir.
-- Fiyatlar ayrı bir tabloda (product_prices) tutulur; anon rolünün bu tabloya
-- hiçbir yetkisi yoktur. Böylece kural istemciye değil veritabanına bağlıdır.

-- ---------------------------------------------------------------------------
-- Tipler
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('customer', 'admin');
create type public.order_status as enum ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled');

-- ---------------------------------------------------------------------------
-- Ortak yardımcılar
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiller (müşteri bilgileri)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Zorunlu alanlar (structure.md > Müşteri > MECBURI)
  full_name text not null default '',
  phone text not null default '',
  address text not null default '',
  country text not null default '',
  -- İsteğe bağlı alanlar
  tax_number text,
  account_code text, -- "Cari kimliği"
  role public.user_role not null default 'customer',
  -- İleride ödeme sistemi için (CLAUDE.md)
  plan_tier text not null default 'free' check (plan_tier in ('free', 'pro')),
  subscription_status text not null default 'inactive'
    check (subscription_status in ('inactive', 'trialing', 'active', 'past_due', 'canceled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Oturumdaki kullanıcı yönetici mi? (RLS içinde özyinelemeyi önlemek için security definer)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

-- Kayıtta profil oluştur: kayıt formundaki alanlar user metadata olarak gelir.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, address, country, tax_number, account_code)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(new.raw_user_meta_data ->> 'address', ''),
    coalesce(new.raw_user_meta_data ->> 'country', ''),
    nullif(new.raw_user_meta_data ->> 'tax_number', ''),
    nullif(new.raw_user_meta_data ->> 'account_code', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Kullanıcılar kendi rol / plan / abonelik alanlarını değiştiremez (CLAUDE.md > Güvenlik).
-- Yalnızca yönetici veya sunucu tarafı (service_role, SQL editörü) değiştirebilir.
-- Not: security definer DEĞİL; current_user çağıranın rolü (authenticated/anon) kalmalı.
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.role is distinct from old.role
      or new.plan_tier is distinct from old.plan_tier
      or new.subscription_status is distinct from old.subscription_status
      or new.id is distinct from old.id)
     and current_user in ('authenticated', 'anon')
     and not public.is_admin() then
    raise exception 'Bu alanları değiştirme yetkiniz yok' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_privileged_columns
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_columns();

alter table public.profiles enable row level security;

create policy "profiles: kendi profilini veya admin hepsini görür"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles: kendi profilini veya admin hepsini günceller"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles: admin siler"
  on public.profiles for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Kategoriler ve ürünler (herkese açık)
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  image_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete restrict,
  sku text not null unique,
  slug text not null unique,
  name text not null,
  description text not null default '',
  unit text not null default 'adet',
  image_url text,
  stock integer not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_category_id_idx on public.products (category_id);
create index products_name_idx on public.products (name);

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

alter table public.categories enable row level security;
alter table public.products enable row level security;

create policy "categories: herkes görür"
  on public.categories for select to anon, authenticated
  using (true);

create policy "categories: admin ekler"
  on public.categories for insert to authenticated
  with check ((select public.is_admin()));
create policy "categories: admin günceller"
  on public.categories for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "categories: admin siler"
  on public.categories for delete to authenticated
  using ((select public.is_admin()));

create policy "products: herkes aktif ürünleri, admin hepsini görür"
  on public.products for select to anon, authenticated
  using (is_active or (select public.is_admin()));

create policy "products: admin ekler"
  on public.products for insert to authenticated
  with check ((select public.is_admin()));
create policy "products: admin günceller"
  on public.products for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "products: admin siler"
  on public.products for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Fiyatlar (yalnızca giriş yapmış kullanıcılar)
-- ---------------------------------------------------------------------------
create table public.product_prices (
  product_id uuid primary key references public.products (id) on delete cascade,
  price numeric(12, 2) not null check (price >= 0),
  currency text not null default 'TRY',
  updated_at timestamptz not null default now()
);

create trigger product_prices_set_updated_at
  before update on public.product_prices
  for each row execute function public.set_updated_at();

alter table public.product_prices enable row level security;

create policy "product_prices: giriş yapmış kullanıcılar görür"
  on public.product_prices for select to authenticated
  using (true);
create policy "product_prices: admin ekler"
  on public.product_prices for insert to authenticated
  with check ((select public.is_admin()));
create policy "product_prices: admin günceller"
  on public.product_prices for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "product_prices: admin siler"
  on public.product_prices for delete to authenticated
  using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Siparişler
-- ---------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  status public.order_status not null default 'pending',
  total numeric(12, 2) not null check (total >= 0),
  currency text not null default 'TRY',
  -- Sipariş anındaki müşteri bilgileri (profil sonradan değişse de korunur)
  shipping_full_name text not null,
  shipping_phone text not null,
  shipping_address text not null,
  shipping_country text not null,
  tax_number text,
  account_code text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_user_id_idx on public.orders (user_id, created_at desc);

create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  product_name text not null,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(12, 2) not null check (line_total >= 0)
);

create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_product_id_idx on public.order_items (product_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- Müşteri sipariş tablolarına doğrudan yazamaz; sipariş yalnızca place_order() ile oluşur.
create policy "orders: sahibi veya admin görür"
  on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "orders: admin günceller"
  on public.orders for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "orders: admin siler"
  on public.orders for delete to authenticated
  using ((select public.is_admin()));

create policy "order_items: sipariş sahibi veya admin görür"
  on public.order_items for select to authenticated
  using (
    (select public.is_admin())
    or exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = (select auth.uid())
    )
  );
create policy "order_items: admin günceller"
  on public.order_items for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "order_items: admin siler"
  on public.order_items for delete to authenticated
  using ((select public.is_admin()));

-- Sipariş oluşturma: fiyatlar sunucuda hesaplanır, stok düşülür.
-- p_items: [{"product_id": "<uuid>", "quantity": 3}, ...]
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
  if not found
     or btrim(v_profile.full_name) = ''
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

-- ---------------------------------------------------------------------------
-- Yetkiler: RLS'e ek olarak rol bazlı tablo yetkileri
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.categories, public.products, public.product_prices,
  public.orders, public.order_items from anon, authenticated;

grant select on public.categories, public.products to anon;
grant select, insert, update, delete on public.categories, public.products, public.product_prices to authenticated;
grant select, update, delete on public.profiles, public.orders, public.order_items to authenticated;

revoke execute on function public.place_order(jsonb, text) from public, anon;
grant execute on function public.place_order(jsonb, text) to authenticated;
-- anon da çalıştırabilmeli: products politikası anon için de is_admin() çağırır (her zaman false döner).
grant execute on function public.is_admin() to anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
