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

## Roller ve izinler

Yetkiler izin tabanlıdır (`roles`, `permissions`, `role_permissions`). Üç sistem rolü varsayılan izinlerle gelir; yönetici Yönetim > Roller ve izinler sayfasından yeni rol / izin oluşturup her rolün izinlerini seçebilir.

| Rol | Varsayılan izinler |
| --- | --- |
| Müşteri (`customer`) | Fiyatları görür, kendi adına sipariş verir (yönetici onayından sonra). |
| Satış temsilcisi (`sales_rep`) | Atanmış müşterilerin siparişlerini görür, onlar adına sipariş verir, sipariş durumunu günceller ("Onay bekleyenler" sayfası). |
| Yönetici (`admin`) | Tüm izinler (değiştirilemez, silinemez). |

- Siteden kayıt olan herkes müşteridir ve yönetici onayını bekler.
- Satış temsilcisi, yönetici veya özel rollerdeki hesaplar Yönetim > Üyeler > Personel ekle ile açılır (`admin-create-user` Edge Function).
- Yöneticinin oluşturduğu yeni izinler, kodda kullanılana kadar yalnız etikettir.

## Veritabanı testleri (yerel PostgreSQL)

```bash
psql -v ON_ERROR_STOP=1 -f supabase/tests/supabase_shim.sql
for f in supabase/migrations/*.sql; do psql -v ON_ERROR_STOP=1 -f "$f"; done
psql -v ON_ERROR_STOP=1 -f supabase/seed.sql -f supabase/tests/rls_test.sql
```

## Demo verisi

Canlı veritabanında e-postası `@demo.example.com` ile biten 15 demo hesap (3 satış temsilcisi, 12 müşteri) ve demo siparişleri vardır. Şifreler repoda tutulmaz. Kaldırmak için `supabase/scripts/demo_cleanup.sql` dosyasını Supabase SQL editöründe çalıştırın.
