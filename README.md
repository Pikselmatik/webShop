# webShop

B2B müşterilerin ürünleri görüp sipariş verebildiği; iOS, Android ve Web'de tek kod tabanıyla çalışan webshop.

## Kurulum

```bash
npm install
cp .env.example .env      # Supabase URL ve publishable (anon) anahtar
npx expo start --web      # web önizleme
npx expo start            # Expo Go / development build
```

### Yönetici atama

Supabase SQL editöründen:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'yonetici@ornek.com');
```

## Roller

| Rol | Yapabildikleri |
| --- | --- |
| Müşteri | Yönetici onayından sonra fiyatları görür, kendi adına sipariş verir. |
| Satış temsilcisi (`sales_rep`) | Kendisine atanmış müşterileri görür; sepette müşteriyi seçip onun adına sipariş verir. |
| Yönetici (`admin`) | Her şey: üye onayı, rol ve temsilci atama, sipariş durumu, ürün/fiyat/stok, popüler kategoriler. |

Rol ve temsilci ataması Yönetim > Üyeler ekranından yapılır. Popüler kategoriler Yönetim > Kategoriler'den sabitlenir; boş kalan yerler son 90 günün satışına göre dolar.

## Veritabanı testleri (yerel PostgreSQL)

```bash
psql -v ON_ERROR_STOP=1 -f supabase/tests/supabase_shim.sql
for f in supabase/migrations/*.sql; do psql -v ON_ERROR_STOP=1 -f "$f"; done
psql -v ON_ERROR_STOP=1 -f supabase/seed.sql -f supabase/tests/rls_test.sql
```

## Demo verisi

Canlı veritabanında e-postası `@demo.example.com` ile biten 15 demo hesap (3 satış temsilcisi, 12 müşteri) ve demo siparişleri vardır. Şifreler repoda tutulmaz. Kaldırmak için `supabase/scripts/demo_cleanup.sql` dosyasını Supabase SQL editöründe çalıştırın.
