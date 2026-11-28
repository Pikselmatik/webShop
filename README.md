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
