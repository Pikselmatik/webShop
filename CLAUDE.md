# Proje Özeti
Bu proje; iOS, Android ve Web platformlarında tek kod tabanıyla çalışan, Expo (React Native), Expo Router ve TypeScript ile geliştirilmiş kapsamlı bir webshop (müşterilerin ürünleri görüp, sipariş verebileceği) uygulamadır.
- **UI & Tasarım Sistemi:** NativeWind (Tailwind CSS) + Material Design 3 (M3) prensipleri (React Native Paper veya özel M3 bileşenleri)
- **Backend & Veritabanı:** Supabase (PostgreSQL, Auth, Storage, Edge Functions)
- **Ödeme Altyapısı:** İlk aşamada aktif değil, ancak ileride Stripe / RevenueCat entegrasyonuna uygun modüler abonelik/plan şeması üzerine kuruludur.

# Temel Komutlar
- Tüm platformlar için geliştirme sunucusu: `npx expo start`
- Web geliştirme önizlemesi: `npx expo start --web`
- iOS simülatör başlatma: `npx expo run:ios`
- Android emülatör başlatma: `npx expo run:android`
- Tip kontrolü: `npx tsc --noEmit`
- Lint: `npm run lint`
- Birim ve bileşen testleri: `npm test`
- Supabase veritabanı tiplerini güncelleme: `npx supabase gen types typescript --linked > types/database.types.ts`

# Mimari ve Dizin Yapısı
- `app/`: Expo Router dosya tabanlı yönlendirme (hem mobil hem web URL rotaları)
- `components/ui/`: Material Design 3 standartlarında NativeWind ile stillendirilmiş ortak bileşenler (Button, Card, TextInput, Dialog, FAB vb.)
- `components/features/`: İş mantığına bağlı özellik bileşenleri
- `hooks/`: Özel React hook'ları, oturum yönetimi, yetki kontrolü ve veri çekme mantığı
- `services/`: Supabase istemcisi (`supabase.ts`) ve veritabanı sorgu servisleri
- `services/billing/`: İleride eklenecek ödeme/abonelik sağlayıcısı için soyutlanmış arayüzler (şimdilik ücretsiz/varsayılan plan döner)
- `supabase/migrations/`: Veritabanı şema değişiklikleri ve RLS (Row Level Security) politikaları
- `supabase/functions/`: Karmaşık iş mantığı ve üçüncü parti API entegrasyonları (TypeScript)
- `types/`: Otomatik üretilen veritabanı tipleri (`database.types.ts`) ve uygulama arayüzleri
- `constants/theme.ts`: Material Design 3 renk token'ları (`primary`, `surface`, `onSurface`, `outline`), elevation ve tipografi ölçekleri
- `__tests__/`: Birim ve bileşen test dosyaları

# UI ve Tasarım Sistemi (NativeWind + Material Design 3)
- Stil tanımlamalarında `StyleSheet.create` yerine NativeWind `className` prop'unu kullan.
- Material Design 3 görsel diline sadık kal: belirgin yüzey katmanları (surface elevation), yuvarlatılmış köşeler (`rounded-xl`, `rounded-2xl`), yüzen eylem butonları (FAB) ve dokunma geri bildirimleri (ripple / active state).
- Renkleri sabit hex kodları olarak yazma; `tailwind.config.js` içinde tanımlı Material renk token'larını (`bg-primary`, `text-on-surface`, `border-outline`) kullan ve açık/koyu tema (light/dark mode) desteğini koru.
- Web görünümünde masaüstü tarayıcı genişliklerini hesaba kat; dar mobil ekranlarda alt gezinme çubuğu (Bottom Navigation), geniş web ekranlarında yan gezinme rayı (Navigation Rail / Drawer) ve `max-w-5xl mx-auto` ortalama kullan.
- Dokunma hedeflerini (buton, ikon) hem mobil dokunmatik ekranlar hem de web fare imleci için en az `48x48dp` (`min-h-12 min-w-12`) boyutunda tut.

# Çok Platformlu (iOS, Android & Web) Geliştirme Kuralları
- Standart HTML etiketleri (`<div>`, `<span>`, `<p>`) kullanma; her zaman React Native bileşenlerini (`<View>`, `<Text>`, `<Pressable>`) tercih et.
- Platforma özgü kod gerektiğinde `Platform.OS` kontrolü yerine dosya uzantısı ayrımını (`.ios.tsx`, `.android.tsx`, `.web.tsx`) kullan.
- Mobil cihazlarda çentik (notch) ve durum çubuğu taşmalarını önlemek için `react-native-safe-area-context` (`SafeAreaView`) kullan.

# Veritabanı, Backend ve Gelecekteki Ödeme Hazırlığı (Supabase)
- Kullanıcı profili tablosunda (`profiles`) baştan `plan_tier` (örn. `'free'`, `'pro'`) ve `subscription_status` alanlarını tanımla; özellik kısıtlamalarını `useSubscription()` hook'u üzerinden kontrol et ki ileride ödeme sistemi eklendiğinde sadece `services/billing/` katmanı güncellensin.
- Veritabanı şeması değiştiğinde mutlaka `types/database.types.ts` dosyasını yeniden üret ve sorgularda bu tipleri kullan.
- Doğrudan bileşen içinden `supabase.from(...)` çağrısı yapma; tüm veri erişimini `services/` altındaki fonksiyonlara izole et.
- Büyük veri listelerinde sayfalama (`.range(from, to)`) olmadan sorgu atma.

# Kodlama Kuralları
- `any` tipini kullanma; dış kaynaklardan veya formlardan gelen verileri `zod` ile doğrula.
- Mevcut bileşen veya yardımcı fonksiyon varsa yenisini yazmak yerine onu genişlet.

# Test Standartları
- Her yeni servis fonksiyonu (`services/`), hook (`hooks/`) ve ortak bileşen için Jest / React Native Testing Library ile test yaz.
- Hata düzeltmelerinde (bugfix) önce hatayı yeniden üreten bir test ekle, ardından düzeltmeyi yap.
- Görevi tamamlamadan önce `npx tsc --noEmit` ve `npm test` komutlarının hatasız geçtiğini doğrula.

# Git İş Akışı
- Kodda herhangi bir değişiklik yapmadan önce her zaman GitHub'daki son sürümü çek (`git fetch origin` ve ardından `main`'i çalışılan dala al, örn. `git merge origin/main`). Değişikliği bu güncel sürümün üzerine yap. PR açmadan hemen önce de tekrar çek; arada `main` değiştiyse önce birleştir (proje sahibinin kalıcı talimatı).
- Doğrudan `main` dalına (branch) commit atma; `feat/kisa-aciklama` veya `fix/kisa-aciklama` formatında yeni dal aç.
- Commit mesajlarında Conventional Commits standardını kullan (örn. `feat: material 3 kart bileşeni eklendi`, `fix: web yan menü taşması çözüldü`).
- Değişiklikleri tek devasa commit yerine küçük, anlamlı parçalara bölerek commit'le.
- Her değişiklik için `main` dalına bir Pull Request aç ve testler geçtikten sonra PR'ı `main`'e merge et (proje sahibinin kalıcı talimatı; ayrıca onay isteme).

# Güvenlik Kuralları
- Bu depo GitHub'da **herkese açık (public)**. Repoya ve commit geçmişine giren her şeyi herkes görebilir. Gizli anahtar, gerçek müşteri verisi ya da kişisel bilgi commit'leme. Yeni bir gizli dosya türü eklenirse önce `.gitignore`'a ekle.
- Tüm veritabanı tablolarında **Row Level Security (RLS)** politikalarını aktif et; kullanıcıların kendi `plan_tier` alanlarını istemciden doğrudan değiştirmesini RLS ile engelle.
- Supabase oturum jetonlarını mobil cihazlarda `expo-secure-store`, web'de güvenli depolama adaptörü ile sakla.
- Ortam değişkenlerinde yalnızca `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_ANON_KEY` anahtarlarını istemci tarafında kullan; `SERVICE_ROLE_KEY` anahtarını asla istemci koduna veya repoya ekleme.

# Dikkat Edilecekler (Gotchas)
- Web'de çalışan bazı kütüphaneler (doğrudan `window` veya `document` erişimi olanlar) iOS/Android derlemesini kırar; paket eklerken Expo ve React Native Web uyumluluğunu kontrol et.
- NativeWind v4+ kullanırken `global.css` ve `metro.config.js` yapılandırmalarının bozulmamasına dikkat et; web ve mobil stil derlemelerini her büyük UI değişikliğinde test et.
- `tailwind.config.js` içinde `darkMode: 'class'` kalmalı. `'media'` yapılırsa web geliştirme sunucusunda "Cannot manually set color scheme, as dark mode is type 'media'" hatası çıkar. Koyu tema yine sistem ayarını izler, çünkü renkler `global.css`'teki `@media (prefers-color-scheme: dark)` değişkenlerinden gelir.
- Yeni bir native modül eklendiğinde Expo Go yerine Development Build (`npx expo prebuild`) gerekeceğini unutma.
