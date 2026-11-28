# webShop

B2B müşterilerin ürünleri görüp sipariş verebildiği; iOS, Android ve Web'de tek kod tabanıyla çalışan webshop.
Kurallar için [`CLAUDE.md`](CLAUDE.md) ve [`structure.md`](structure.md) dosyalarına bakın.

**Teknoloji:** Expo (React Native) + Expo Router + TypeScript · NativeWind + Material Design 3 · Supabase (PostgreSQL, Auth, RLS)

## Kurulum

```bash
npm install
cp .env.example .env      # Supabase URL ve publishable (anon) anahtar
npx expo start --web      # web önizleme
npx expo start            # Expo Go / development build
```

## Komutlar

| Komut | Açıklama |
| --- | --- |
| `npx tsc --noEmit` | Tip kontrolü |
| `npm run lint` | ESLint (`expo lint`) |
| `npm test` | Jest + React Native Testing Library |
| `npm run db:seed:generate` | `supabase/seed.sql` dosyasını yeniden üretir (10 kategori × 10 ürün) |
| `npx supabase gen types typescript --linked > types/database.types.ts` | Veritabanı tiplerini günceller |

## Veritabanı

- Şema ve RLS politikaları: [`supabase/migrations/`](supabase/migrations)
- Örnek veri (10 kategori, 100 ürün, 100 fiyat): [`supabase/seed.sql`](supabase/seed.sql). Görseller `picsum.photos` yer tutucularıdır.
- RLS duman testi (yerel Postgres): [`supabase/tests/rls_test.sql`](supabase/tests/rls_test.sql)

### Erişim kuralları (structure.md)

Yeni üyeler kayıttan sonra **yönetici onayı bekler** (`profiles.approval_status = 'pending'`). Yönetici, Yönetim > Üyeler ekranından onaylar veya reddeder.

| | Anonim ziyaretçi | Onay bekleyen üye | Onaylı müşteri | Yönetici |
| --- | --- | --- | --- | --- |
| Kategori ve ürün bilgileri | ✓ | ✓ | ✓ | ✓ (gizli ürünler dahil) |
| Fiyatlar (`product_prices`) | ✗ (tabloya yetkisi yok) | ✗ (RLS) | ✓ | ✓ |
| Sipariş verme (`place_order`) | ✗ | ✗ | ✓ (zorunlu profil alanları dolu olmalı) | ✓ |
| Kendi profilini düzenleme | ✗ | ✓ | ✓ | ✓ |
| Siparişleri görme | ✗ | Yalnız kendi | Yalnız kendi | Tümü |
| Üye onaylama / reddetme (`set_customer_approval`) | ✗ | ✗ | ✗ | ✓ |
| Ürün / fiyat / stok / sipariş durumu düzenleme | ✗ | ✗ | ✗ | ✓ |
| `role`, `plan_tier`, `subscription_status`, `approval_status` değiştirme | ✗ | ✗ (tetikleyici engeller) | ✗ | ✓ |

Ödeme sistemi şimdilik yok; siparişler "Onay bekliyor" durumunda oluşur.

Sipariş tutarı istemciden alınmaz; `place_order` fonksiyonu fiyatı veritabanından okur ve stoğu düşer.

### Yönetici atama

Şimdilik Supabase SQL editöründen:

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'yonetici@ornek.com');
```
