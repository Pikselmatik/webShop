-- RLS ve sipariş akışı için duman testi. Yerel bir Postgres'te şema + seed yüklendikten sonra çalıştırın.
-- Her blok başarısızlıkta exception fırlatır.
\set ON_ERROR_STOP 1
begin;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000001', 'musteri@example.com',
   '{"full_name":"Ayşe Yılmaz","phone":"+905551112233","address":"Kadıköy, İstanbul","country":"Türkiye"}'),
  ('00000000-0000-0000-0000-000000000002', 'eksik@example.com', '{}'),
  ('00000000-0000-0000-0000-000000000003', 'admin@example.com',
   '{"full_name":"Yönetici","phone":"1","address":"x","country":"TR"}');
update public.profiles set role = 'admin', approval_status = 'approved' where id = '00000000-0000-0000-0000-000000000003';

-- 0) Onay bekleyen müşteri fiyat göremez ve sipariş veremez
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
do $$ begin
  if (select approval_status from public.profiles where id = '00000000-0000-0000-0000-000000000001') <> 'pending' then
    raise exception 'yeni üye pending başlamalı';
  end if;
  if exists (select 1 from public.product_prices) then raise exception 'onaysız müşteri fiyat görmemeli'; end if;
  begin
    perform public.place_order(jsonb_build_array(jsonb_build_object('product_id', (select id from public.products limit 1), 'quantity', 1)));
    raise exception 'onaysız müşteri sipariş verememeli';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set approval_status = 'approved' where id = '00000000-0000-0000-0000-000000000001';
    raise exception 'müşteri kendini onaylayamamalı';
  exception when insufficient_privilege then null; end;
  begin
    perform public.set_customer_approval('00000000-0000-0000-0000-000000000001', 'approved');
    raise exception 'müşteri set_customer_approval çağıramamalı';
  exception when insufficient_privilege then null; end;
end $$;

-- Yönetici müşteriyi onaylar (eksik profilli kullanıcı da onaylanır, sipariş kontrolü ayrıca yapılır)
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
select public.set_customer_approval('00000000-0000-0000-0000-000000000001', 'approved');
select public.set_customer_approval('00000000-0000-0000-0000-000000000002', 'approved');
do $$ begin
  if (select approved_by from public.profiles where id = '00000000-0000-0000-0000-000000000001') <> '00000000-0000-0000-0000-000000000003' then
    raise exception 'onaylayan kaydedilmeli';
  end if;
end $$;
reset role;

-- 1) Anonim kullanıcı ürünleri görür, fiyatları göremez
set local role anon;
do $$ begin
  if (select count(*) from public.products) <> 100 then raise exception 'anon 100 ürünü görmeli'; end if;
  begin
    perform 1 from public.product_prices limit 1;
    raise exception 'anon fiyatları görmemeli';
  exception when insufficient_privilege then null; end;
  begin
    perform public.place_order('[]'::jsonb);
    raise exception 'anon sipariş verememeli';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 2) Müşteri fiyatları görür, sipariş verir, rolünü değiştiremez
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
do $$
declare v_order uuid; v_pid uuid; v_price numeric; v_stock int;
begin
  if (select count(*) from public.product_prices) <> 100 then raise exception 'müşteri 100 fiyatı görmeli'; end if;
  select p.id, pp.price, p.stock into v_pid, v_price, v_stock
    from public.products p join public.product_prices pp on pp.product_id = p.id where p.sku = 'OFS-001';
  v_order := public.place_order(jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 3)), 'Test');
  if (select total from public.orders where id = v_order) <> v_price * 3 then raise exception 'toplam yanlış'; end if;
  if (select stock from public.products where id = v_pid) <> v_stock - 3 then raise exception 'stok düşmedi'; end if;
  if (select count(*) from public.order_items where order_id = v_order) <> 1 then raise exception 'kalem yok'; end if;
  begin
    update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000001';
    raise exception 'müşteri rolünü değiştirememeli';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set plan_tier = 'pro' where id = '00000000-0000-0000-0000-000000000001';
    raise exception 'müşteri planını değiştirememeli';
  exception when insufficient_privilege then null; end;
  update public.profiles set phone = '+905550000000' where id = '00000000-0000-0000-0000-000000000001';
  update public.product_prices set price = 1;
  if exists (select 1 from public.product_prices where price = 1) then raise exception 'müşteri fiyat değiştirememeli'; end if;
  if (select count(*) from public.profiles) <> 1 then raise exception 'müşteri yalnız kendi profilini görmeli'; end if;
  begin
    insert into public.orders (user_id, total, shipping_full_name, shipping_phone, shipping_address, shipping_country)
    values ('00000000-0000-0000-0000-000000000001', 0, 'a', 'b', 'c', 'd');
    raise exception 'müşteri doğrudan sipariş ekleyememeli';
  exception when insufficient_privilege then null; end;
  begin
    perform public.place_order(jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 999999)));
    raise exception 'stok kontrolü çalışmadı';
  exception when invalid_parameter_value then null; end;
end $$;

-- 3) Zorunlu bilgileri eksik kullanıcı sipariş veremez ve diğer siparişleri göremez
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
do $$ begin
  if exists (select 1 from public.orders) then raise exception 'başkasının siparişini görmemeli'; end if;
  begin
    perform public.place_order(jsonb_build_array(jsonb_build_object('product_id', (select id from public.products limit 1), 'quantity', 1)));
    raise exception 'eksik profil sipariş verememeli';
  exception when invalid_parameter_value then null; end;
end $$;

-- 4) Yönetici her şeyi yapar
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$ begin
  if (select count(*) from public.profiles) <> 3 then raise exception 'admin tüm profilleri görmeli'; end if;
  if (select count(*) from public.orders) <> 1 then raise exception 'admin tüm siparişleri görmeli'; end if;
  update public.orders set status = 'confirmed';
  update public.profiles set plan_tier = 'pro' where id = '00000000-0000-0000-0000-000000000001';
  update public.product_prices set price = price + 1 where product_id = (select id from public.products where sku = 'KRT-001');
  insert into public.categories (slug, name) values ('test', 'Test');
end $$;
reset role;

select 'RLS testleri geçti' as sonuc;
rollback;
