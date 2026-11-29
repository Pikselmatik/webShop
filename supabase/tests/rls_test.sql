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
    update public.profiles set account_code = 'C-9999' where id = '00000000-0000-0000-0000-000000000001';
    raise exception 'müşteri kendi müşteri kodunu değiştirememeli';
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
  begin
    update public.orders set status = 'confirmed';
    raise exception 'yönetici sipariş durumunu doğrudan değiştirememeli';
  exception when insufficient_privilege then null; end;
  begin
    perform public.place_order(jsonb_build_array(jsonb_build_object('product_id', (select id from public.products limit 1), 'quantity', 1)));
    raise exception 'yönetici sipariş verememeli';
  exception when insufficient_privilege then null; end;
  update public.profiles set account_code = 'C-9001' where id = '00000000-0000-0000-0000-000000000001';
  if public.member_email('00000000-0000-0000-0000-000000000001') <> 'musteri@example.com' then
    raise exception 'yönetici üyenin e-postasını görmeli';
  end if;
  update public.product_prices set price = price + 1 where product_id = (select id from public.products where sku = 'KRT-001');
  insert into public.categories (slug, name) values ('test', 'Test');
end $$;
reset role;

-- 5) Satış temsilcisi: yalnız kendi müşterileri, onlar adına sipariş, durum değiştiremez
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000004', 'temsilci@example.com',
   '{"full_name":"Saha Temsilcisi","phone":"2","address":"y","country":"TR"}'),
  ('00000000-0000-0000-0000-000000000005', 'bayi@example.com',
   '{"full_name":"Bayi Market","phone":"3","address":"z","country":"TR"}'),
  ('00000000-0000-0000-0000-000000000006', 'diger@example.com',
   '{"full_name":"Diğer Müşteri","phone":"4","address":"w","country":"TR"}');
update public.profiles set approval_status = 'approved' where id in (
  '00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000006');
update public.profiles set role = 'sales_rep', approval_status = 'approved' where id = '00000000-0000-0000-0000-000000000004';
update public.profiles set sales_rep_id = '00000000-0000-0000-0000-000000000004' where id = '00000000-0000-0000-0000-000000000005';
do $$ begin
  begin
    update public.profiles set sales_rep_id = '00000000-0000-0000-0000-000000000003' where id = '00000000-0000-0000-0000-000000000006';
    raise exception 'temsilci olmayan biri atanamamalı';
  exception when invalid_parameter_value then null; end;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
do $$
declare v_order uuid; v_pid uuid;
begin
  if (select count(*) from public.product_prices) <> 100 then raise exception 'temsilci fiyatları görmeli'; end if;
  if (select count(*) from public.profiles) <> 2 then raise exception 'temsilci yalnız kendini ve atanmış müşterisini görmeli'; end if;
  if exists (select 1 from public.profiles where id = '00000000-0000-0000-0000-000000000006') then
    raise exception 'temsilci atanmamış müşteriyi görmemeli';
  end if;
  select id into v_pid from public.products where sku = 'KRT-001';
  v_order := public.place_order_for_customer('00000000-0000-0000-0000-000000000005',
    jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 2)), 'Saha siparişi');
  if (select user_id from public.orders where id = v_order) <> '00000000-0000-0000-0000-000000000005' then
    raise exception 'sipariş müşteri adına açılmalı';
  end if;
  if (select created_by from public.orders where id = v_order) <> '00000000-0000-0000-0000-000000000004' then
    raise exception 'siparişi giren temsilci kaydedilmeli';
  end if;
  if (select count(*) from public.order_items where order_id = v_order) <> 1 then raise exception 'temsilci kalemleri görmeli'; end if;
  begin
    perform public.place_order_for_customer('00000000-0000-0000-0000-000000000006',
      jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 1)));
    raise exception 'temsilci atanmamış müşteri adına sipariş verememeli';
  exception when insufficient_privilege then null; end;
  begin
    perform public.create_order_internal('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000004',
      jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 1)), null);
    raise exception 'iç sipariş fonksiyonu doğrudan çağrılamamalı';
  exception when insufficient_privilege then null; end;
  update public.orders set status = 'cancelled' where id = v_order;
  if (select status from public.orders where id = v_order) <> 'confirmed' then raise exception 'temsilci durumu doğrudan değiştirememeli'; end if;
  -- Temsilci müşteri satırını güncelleyemez (RLS: 0 satır etkilenir)
  update public.profiles set sales_rep_id = null, phone = '9' where id = '00000000-0000-0000-0000-000000000005';
  if (select sales_rep_id from public.profiles where id = '00000000-0000-0000-0000-000000000005') is null then
    raise exception 'temsilci atamayı değiştirememeli';
  end if;
  begin
    perform public.admin_dashboard();
    raise exception 'temsilci yönetici panelini görememeli';
  exception when insufficient_privilege then null; end;
end $$;

-- Atanmış müşteri kendi siparişini görür; temsilci fonksiyonunu kullanamaz
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
do $$ begin
  if (select count(*) from public.orders) <> 1 then raise exception 'müşteri temsilcinin açtığı siparişi görmeli'; end if;
  begin
    perform public.place_order_for_customer('00000000-0000-0000-0000-000000000006',
      jsonb_build_array(jsonb_build_object('product_id', (select id from public.products limit 1), 'quantity', 1)));
    raise exception 'müşteri başkası adına sipariş verememeli';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 5b) Sipariş akışı: temsilcinin aldığı sipariş doğrudan onaylı; müşterinin verdiği sipariş temsilcinin
--     onayına düşer, temsilci yalnız onaylar / iptal eder, karar kesindir; iptalde stok geri döner.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
do $$
declare v_order uuid;
begin
  select id into v_order from public.orders where note = 'Saha siparişi';
  if (select status from public.orders where id = v_order) <> 'confirmed' then raise exception 'temsilcinin aldığı sipariş onaylı olmalı'; end if;
  begin
    perform public.set_order_status(v_order, 'cancelled');
    raise exception 'sonuçlanmış sipariş değiştirilmemeli';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.place_order(jsonb_build_array(jsonb_build_object('product_id', (select id from public.products limit 1), 'quantity', 1)));
    raise exception 'temsilci kendi adına sipariş verememeli';
  exception when insufficient_privilege then null; end;
end $$;

-- Müşteri iki sipariş verir; durumu kendisi değiştiremez
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
do $$
declare v_pid uuid;
begin
  select id into v_pid from public.products where sku = 'KRT-001';
  perform public.place_order(jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 4)), 'Bayi 1');
  perform public.place_order(jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 5)), 'Bayi 2');
  if (select count(*) from public.orders where status = 'pending') <> 2 then raise exception 'müşteri siparişi onay beklemeli'; end if;
  begin
    perform public.set_order_status((select id from public.orders where note = 'Bayi 1'), 'cancelled');
    raise exception 'müşteri durumu değiştirememeli';
  exception when insufficient_privilege then null; end;
end $$;

-- Temsilci: bildirim, onay, iptal (stok iadesi); başka durum veremez
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
do $$
declare v_stock int;
begin
  if (public.my_notifications() ->> 'pending_orders')::int <> 2 then raise exception 'temsilci bekleyen 2 siparişi görmeli'; end if;
  begin
    perform public.set_order_status((select id from public.orders where note = 'Bayi 1'), 'pending');
    raise exception 'yalnız onay / iptal olmalı';
  exception when invalid_parameter_value then null; end;
  perform public.set_order_status((select id from public.orders where note = 'Bayi 1'), 'confirmed');
  begin
    perform public.set_order_status((select id from public.orders where note = 'Bayi 1'), 'cancelled');
    raise exception 'onaylanan sipariş iptal edilememeli';
  exception when invalid_parameter_value then null; end;
  select stock into v_stock from public.products where sku = 'KRT-001';
  perform public.set_order_status((select id from public.orders where note = 'Bayi 2'), 'cancelled');
  if (select stock from public.products where sku = 'KRT-001') <> v_stock + 5 then raise exception 'iptalde stok geri dönmeli'; end if;
  if (public.my_notifications() ->> 'pending_orders')::int <> 0 then raise exception 'bekleyen sipariş kalmamalı'; end if;
end $$;
reset role;

-- 5c) İskonto: yönetici temsilci limitini tanımlar; limit içi onaylanır, aşan yönetici onayına gider
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
do $$ begin
  begin
    update public.profiles set max_discount_pct = 50 where id = '00000000-0000-0000-0000-000000000004';
    raise exception 'temsilci kendi limitini değiştirememeli';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
update public.profiles set max_discount_pct = 5 where id = '00000000-0000-0000-0000-000000000004';
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
do $$
declare v_pid uuid;
begin
  select id into v_pid from public.products where sku = 'KRT-001';
  perform public.place_order(jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 10)), 'Bayi 3');
  perform public.place_order(jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 10)), 'Bayi 4');
  perform public.place_order(jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', 10)), 'Bayi 5');
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
do $$
declare v_o3 uuid; v_o4 uuid; v_o5 uuid; v_list numeric; v_item uuid;
begin
  select id into v_o3 from public.orders where note = 'Bayi 3';
  select id into v_o4 from public.orders where note = 'Bayi 4';
  select id into v_o5 from public.orders where note = 'Bayi 5';
  select id, list_price into v_item, v_list from public.order_items where order_id = v_o3;
  if public.confirm_order_with_discounts(v_o3, jsonb_build_object(v_item::text, 3), 0) <> 'confirmed' then
    raise exception 'limit içi iskonto doğrudan onaylanmalı';
  end if;
  if (select total from public.orders where id = v_o3) <> round(round(v_list * 0.97, 2) * 10, 2) then
    raise exception 'ürün iskontosu toplama yansımalı';
  end if;
  if public.confirm_order_with_discounts(v_o4, '{}'::jsonb, 8) <> 'awaiting_approval' then
    raise exception 'limit aşan fatura altı iskonto yönetici onayına gitmeli';
  end if;
  select id into v_item from public.order_items where order_id = v_o5;
  if public.confirm_order_with_discounts(v_o5, jsonb_build_object(v_item::text, 10), 0) <> 'awaiting_approval' then
    raise exception 'limit aşan ürün iskontosu yönetici onayına gitmeli';
  end if;
  if (public.my_notifications() ->> 'pending_orders')::int <> 0 then raise exception 'onaya gidenler temsilcide beklememeli'; end if;
  begin
    perform public.decide_discount_approval(v_o4, true);
    raise exception 'temsilci iskontoyu kendisi onaylayamamalı';
  exception when insufficient_privilege then null; end;
  begin
    perform public.confirm_order_with_discounts(v_o3, '{}'::jsonb, 0);
    raise exception 'sonuçlanmış sipariş yeniden onaylanmamalı';
  exception when invalid_parameter_value then null; end;
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$
declare v_o4 uuid; v_o5 uuid;
begin
  select id into v_o4 from public.orders where note = 'Bayi 4';
  select id into v_o5 from public.orders where note = 'Bayi 5';
  if (public.my_notifications() ->> 'pending_discount_approvals')::int <> 2 then raise exception 'yönetici 2 iskonto onayı görmeli'; end if;
  perform public.decide_discount_approval(v_o4, true);
  if (select status from public.orders where id = v_o4) <> 'confirmed' then raise exception 'onaylanan iskonto siparişi onaylamalı'; end if;
  if (select discount_pct from public.orders where id = v_o4) <> 8 then raise exception 'fatura altı iskonto korunmalı'; end if;
  perform public.decide_discount_approval(v_o5, false);
  if (select status from public.orders where id = v_o5) <> 'pending' then raise exception 'reddedilen sipariş temsilciye dönmeli'; end if;
  if (select total from public.orders where id = v_o5) <> (select list_price * 10 from public.order_items where order_id = v_o5) then
    raise exception 'red iskontoyu sıfırlamalı';
  end if;
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
select public.set_order_status((select id from public.orders where note = 'Bayi 5'), 'cancelled');
reset role;

-- Yönetici sipariş durumunu değiştiremez (yalnız temsilci)
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$ begin
  begin
    perform public.set_order_status((select id from public.orders where note = 'Saha siparişi'), 'cancelled');
    raise exception 'yönetici durumu değiştirememeli';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 6) Popüler kategoriler: herkese açık, işaretli olan önce, sonra satışa göre
update public.categories set is_featured = true where slug = 'aydinlatma';
set local role anon;
do $$ begin
  if (select slug from public.popular_categories(5) limit 1) <> 'aydinlatma' then raise exception 'işaretli kategori önce gelmeli'; end if;
  if (select count(*) from public.popular_categories(5)) <> 5 then raise exception '5 kategori dönmeli'; end if;
  -- İkinci sırada satışı olan kategori (siparişler: OFS-001 ve KRT-001)
  if (select slug from public.popular_categories(2) offset 1) not in ('ofis-malzemeleri', 'kirtasiye') then
    raise exception 'satış yapılan kategori öne çıkmalı';
  end if;
  begin
    perform public.admin_category_stats();
    raise exception 'anon satış istatistiği görememeli';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 7) Yönetici paneli ve rol değişikliği
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$ declare v jsonb; begin
  v := public.admin_dashboard();
  if (v ->> 'sales_reps')::int <> 1 then raise exception 'panel temsilci sayısı yanlış'; end if;
  if (v ->> 'orders_30d')::int <> 7 then raise exception 'panel sipariş sayısı yanlış'; end if;
  if jsonb_array_length(v -> 'daily') <> 30 then raise exception 'panel 30 günlük seri dönmeli'; end if;
  if (select count(*) from public.admin_category_stats()) <> (select count(*) from public.categories) then
    raise exception 'her kategori için istatistik olmalı';
  end if;
  begin
    update public.profiles set role = 'customer' where id = '00000000-0000-0000-0000-000000000004';
    raise exception 'personel müşteri yapılamamalı';
  exception when insufficient_privilege then null; end;
  update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000004';
  if (select account_code from public.profiles where id = '00000000-0000-0000-0000-000000000004') is not null then
    raise exception 'personelin müşteri kodu olmamalı';
  end if;
  if (select sales_rep_id from public.profiles where id = '00000000-0000-0000-0000-000000000005') is not null then
    raise exception 'temsilcilikten çıkınca müşterileri boşa düşmeli';
  end if;
  begin
    update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000005';
    raise exception 'müşteri personele çevrilememeli';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 8) Rol ve izinler: yönetici rol / izin oluşturur, izinler veritabanında uygulanır
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000009', 'yeni@example.com', '{"full_name":"Yeni Müşteri","phone":"9","address":"y","country":"TR"}');
do $$ begin
  if (select role from public.profiles where id = '00000000-0000-0000-0000-000000000009') <> 'customer' then
    raise exception 'kayıt olan herkes müşteri olmalı';
  end if;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$ begin
  insert into public.roles (key, name) values ('depo', 'Depo sorumlusu'), ('uye-yon', 'Üye yöneticisi');
  insert into public.permissions (key, name) values ('stock.count', 'Stok sayımı');
  insert into public.role_permissions values ('depo', 'catalog.manage'), ('depo', 'stock.count'), ('uye-yon', 'members.manage'), ('uye-yon', 'members.view');
  begin
    insert into public.role_permissions values ('admin', 'stock.count');
    raise exception 'yönetici rolünün izinleri değiştirilmemeli';
  exception when insufficient_privilege then null; end;
  delete from public.roles where key = 'customer';
  if not exists (select 1 from public.roles where key = 'customer') then raise exception 'sistem rolü silinmemeli'; end if;
  delete from public.permissions where key = 'prices.view';
  if not exists (select 1 from public.permissions where key = 'prices.view') then raise exception 'sistem izni silinmemeli'; end if;
  begin
    update public.roles set key = 'musteri' where key = 'customer';
    raise exception 'sistem rolünün anahtarı değişmemeli';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Personel hesabı sunucuda app_metadata.role ile açılır (admin-create-user); kayıt metadata'sı rol veremez.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000000007', 'depo@example.com', '{"role":"depo"}', '{"full_name":"Depo Sorumlusu"}'),
  ('00000000-0000-0000-0000-000000000008', 'ik@example.com', '{"role":"uye-yon"}', '{"full_name":"Üye Yöneticisi"}'),
  ('00000000-0000-0000-0000-000000000010', 'saha2@example.com', '{"role":"sales_rep"}', '{"full_name":"Saha 2"}'),
  ('00000000-0000-0000-0000-000000000011', 'sahte@example.com', '{}', '{"full_name":"Sahte","role":"admin"}');
do $$ begin
  if (select role || approval_status from public.profiles where id = '00000000-0000-0000-0000-000000000007') <> 'depoapproved' then
    raise exception 'personel onaylı ve kendi rolüyle açılmalı';
  end if;
  if (select account_code from public.profiles where id = '00000000-0000-0000-0000-000000000010') is not null then
    raise exception 'personelin müşteri kodu olmamalı';
  end if;
  if (select role from public.profiles where id = '00000000-0000-0000-0000-000000000011') <> 'customer' then
    raise exception 'kayıt formundan rol verilememeli';
  end if;
  if (select count(*) from public.profiles where role = 'customer' and account_code is null) > 0 then
    raise exception 'her müşterinin kodu olmalı';
  end if;
  if (select count(distinct account_code) from public.profiles where role = 'customer') <> (select count(*) from public.profiles where role = 'customer') then
    raise exception 'müşteri kodları benzersiz olmalı';
  end if;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
update public.profiles set sales_rep_id = '00000000-0000-0000-0000-000000000010' where id = '00000000-0000-0000-0000-000000000006';
do $$ begin
  begin
    update public.profiles set account_code = 'C-9001' where id = '00000000-0000-0000-0000-000000000006';
    raise exception 'müşteri kodu benzersiz olmalı';
  exception when unique_violation then null; end;
end $$;

-- Özel rol: katalog izniyle fiyat değiştirir, üyeleri göremez, rol oluşturamaz
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000007';
do $$ begin
  update public.product_prices set price = 123.45 where product_id = (select id from public.products where sku = 'KRT-001');
  if (select price from public.product_prices where product_id = (select id from public.products where sku = 'KRT-001')) <> 123.45 then
    raise exception 'katalog izni fiyat değiştirebilmeli';
  end if;
  if (select count(*) from public.profiles) <> 1 then raise exception 'üye görme izni olmadan yalnız kendini görmeli'; end if;
  if not (public.my_permissions() @> array['catalog.manage', 'stock.count']) then raise exception 'özel rolün izinleri dönmeli'; end if;
  if public.has_permission('orders.view_all') then raise exception 'verilmeyen izin olmamalı'; end if;
  begin
    insert into public.roles (key, name) values ('hack', 'Hack');
    raise exception 'yönetici olmayan rol oluşturamamalı';
  exception when insufficient_privilege then null; end;
end $$;

-- Üye yönetimi izni yönetici rolü atayamaz
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000008';
do $$ begin
  if (select count(*) from public.profiles) < 9 then raise exception 'üye görme izni tüm üyeleri göstermeli'; end if;
  begin
    update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-000000000008';
    raise exception 'üye yöneticisi kendini yönetici yapamamalı';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set role = 'sales_rep' where id = '00000000-0000-0000-0000-000000000009';
    raise exception 'müşteri temsilci yapılamamalı';
  exception when insufficient_privilege then null; end;
  begin
    perform public.member_email('00000000-0000-0000-0000-000000000003');
  exception when insufficient_privilege then raise exception 'üye görme izniyle e-posta görülebilmeli'; end;
  begin
    perform public.set_customer_approval('00000000-0000-0000-0000-000000000009', 'approved');
    raise exception 'onay izni olmadan üyelik onaylanmamalı';
  exception when insufficient_privilege then null; end;
end $$;

-- Onaysız kullanıcının izni yok; izin kaldırılınca temsilcinin müşterileri boşa düşer
set local request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
do $$ begin
  if public.user_has_permission('00000000-0000-0000-0000-000000000009', 'prices.view') then raise exception 'onaysız kullanıcı fiyat görmemeli'; end if;
  if (public.my_notifications() ->> 'pending_members')::int < 1 then raise exception 'bekleyen üye bildirimi sayılmalı'; end if;
  delete from public.role_permissions where role_key = 'sales_rep' and permission_key = 'orders.place_for_customers';
  if (select sales_rep_id from public.profiles where id = '00000000-0000-0000-0000-000000000006') is not null then
    raise exception 'izin kaldırılınca temsilci ataması kalkmalı';
  end if;
end $$;
-- Onay son adımdır: kargo / teslim durumu ve eski yardımcı fonksiyonlar yok; açık sipariş = karar bekleyen
do $$ begin
  if exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid
             where t.typname = 'order_status' and e.enumlabel in ('shipped', 'delivered')) then
    raise exception 'sipariş durumunda kargo / teslim olmamalı';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
             where n.nspname = 'public' and p.proname in ('can_manage_order', 'is_approved_customer', 'is_sales_rep')) then
    raise exception 'kullanılmayan yardımcı fonksiyonlar kaldırılmalı';
  end if;
  if (public.admin_dashboard() ->> 'open_orders')::int
     <> (select count(*) from public.orders where status in ('pending', 'awaiting_approval')) then
    raise exception 'açık sipariş yalnız karar bekleyenleri saymalı';
  end if;
end $$;
reset role;

select 'RLS testleri geçti' as sonuc;
rollback;
