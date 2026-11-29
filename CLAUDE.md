# Proje Özeti
Bu proje; iOS, Android ve Web platformlarında tek kod tabanıyla çalışan, Expo (React Native), Expo Router ve TypeScript ile geliştirilmiş kapsamlı bir webshop (müşterilerin ürünleri görüp, sipariş verebileceği) uygulamadır.
- **UI & Tasarım Sistemi:** NativeWind (Tailwind CSS) + Material Design 3 (M3) prensipleri (React Native Paper veya özel M3 bileşenleri)
- **Backend & Veritabanı:** Supabase (PostgreSQL, Auth, Storage, Edge Functions)
- **Ödeme / abonelik:** Yok. Plan / abonelik özelliği proje sahibinin isteğiyle kaldırıldı; yeniden ekleme.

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
- `components/features/`: İş mantığına bağlı özellik bileşenleri (ürün kartı, `HeroBento` tanıtım alanı, `PromoTile` pastel kutular)
- `components/admin/`: Yönetim bileşenleri. Müşteriler, Siparişler, Ürünler, Kategoriler sol menüde ayrı sayfalardır (`app/manage/*`, ortak çerçeve `ManageScreen`); `/admin` ("Panel ve personel") yalnız Genel bakış, Personel, Roller ve izinler. Menü öğeleri ve izinleri `components/layout/nav.ts`
- `components/layout/`: Uygulama çerçevesi: `AppShell` (geniş ekranda gri tuval + beyaz panel), `Sidebar` (sol menü), `PageHeader` (sayfa başlığı + sepet hapı + avatar menüsü `UserMenu`). Geniş ekranda Sepet ve Hesabım sol menüde yoktur (sepet hapı ve avatar menüsü); telefonda alt sekme çubuğundadır. Çıkış yapınca ana sayfaya dönülür (`useSession().signOut`)
- `hooks/`: Özel React hook'ları, oturum yönetimi, yetki kontrolü ve veri çekme mantığı
- `services/`: Supabase istemcisi (`supabase.ts`) ve veritabanı sorgu servisleri
- `supabase/migrations/`: Veritabanı şema değişiklikleri ve RLS (Row Level Security) politikaları
- `supabase/functions/`: Karmaşık iş mantığı ve üçüncü parti API entegrasyonları (TypeScript)
- `types/`: Otomatik üretilen veritabanı tipleri (`database.types.ts`) ve uygulama arayüzleri
- `constants/theme.ts`: Renk token'ları (M3 rol adları + `promo-*` pastel tonlar), font aileleri ve tipografi ölçeği. `global.css` bu dosyayla birebir eşleşmeli (test kontrol eder)
- `__tests__/`: Birim ve bileşen test dosyaları

# UI ve Tasarım Sistemi (NativeWind + Material Design 3)
Görsel dil: sade, ferah, "bento" düzenli modern e-ticaret. Açık gri tuval üzerinde beyaz yüzeyler, büyük yuvarlatılmış köşeler, hap biçimli butonlar, pastel kampanya / kategori kutuları, canlı mavi tek vurgu rengi.
- Stil tanımlamalarında `StyleSheet.create` yerine NativeWind `className` prop'unu kullan.
- Renkleri sabit hex kodları olarak yazma; token'ları kullan (`bg-primary`, `text-on-surface`, `bg-promo-mint`). Açık/koyu tema desteğini koru. Yeni renk gerekiyorsa önce `constants/theme.ts` ve `global.css`'e ekle.
  - Seçili durumlar (filtre çipi, "koyu" buton) `bg-inverse-surface` + `text-inverse-on-surface`; ana eylem `bg-primary`.
  - Pastel kutuların üzerindeki yazı `text-on-promo`.
- Yazı tipi Plus Jakarta Sans. Metin için her zaman `components/ui/Text` kullan (`variant` + gerekirse `weight`); kalınlığı `font-bold`/`fontWeight` ile verme, `Text` doğru font dosyasını seçer (aksi hâlde web'de sahte kalınlık oluşur).
- Köşeler: kartlar `rounded-3xl`, büyük görseller `rounded-[32px]`, buton / çip / arama kutusu `rounded-full`. Kenarlık yerine çoğunlukla yüzey tonu (`bg-surface-container-low`) kullan.
- Düzen (`hooks/useIsWide.ts`):
  - < 768px (telefon): tam ekran, alt gezinme çubuğu.
  - ≥ 768px (iPad dikey dahil): `AppShell` ile sol menü; 1100px altında yalnız ikonlu ray, üstünde yazılı tam menü. Alt gezinme çubuğu gizlenir.
  - İçerik alanı ≥ 960px (`ROOMY_WIDTH`): başlık çubuğu ve tanıtım kutuları tek satır; daha darda iki satıra iner.
  - Sayfa içeriği `Screen` ile `max-w-6xl mx-auto`; her sayfanın başında `PageHeader` (detay sayfalarında `back`).
- Yeni ekranlarda mevcut bileşenleri kullan: `Button` (filled/dark/tonal/outlined/text), `Chip`, `Pill`, `SearchField`, `TextField` (gri kart içinde `onFilled`), `Card` / `PromoTile`, `IconButton` (rozetli), `Avatar`, `Banner`.
- Dokunma hedeflerini (buton, ikon) hem mobil dokunmatik ekranlar hem de web fare imleci için en az `48x48dp` (`min-h-12 min-w-12`) boyutunda tut.
- Tanıtım alanlarında uydurma kampanya / indirim / rakam gösterme; içerik gerçek katalog verisinden gelmeli.

# Çok Platformlu (iOS, Android & Web) Geliştirme Kuralları
- Standart HTML etiketleri (`<div>`, `<span>`, `<p>`) kullanma; her zaman React Native bileşenlerini (`<View>`, `<Text>`, `<Pressable>`) tercih et.
- Platforma özgü kod gerektiğinde `Platform.OS` kontrolü yerine dosya uzantısı ayrımını (`.ios.tsx`, `.android.tsx`, `.web.tsx`) kullan.
- Mobil cihazlarda çentik (notch) ve durum çubuğu taşmalarını önlemek için `react-native-safe-area-context` (`SafeAreaView`) kullan.

# Veritabanı, Backend ve Gelecekteki Ödeme Hazırlığı (Supabase)
- Müşteri rolü sabittir: siteden kayıt olan müşteri olur ve müşteri kalır; personel müşteriye, müşteri personele çevrilemez (`protect_profile_privileged_columns`). Personel hesabı `app_metadata.role` ile açılır (`handle_new_user`).
- Her müşterinin benzersiz müşteri kodu vardır (`profiles.account_code`, `C-1001` biçiminde otomatik); yalnız `members.manage` izni değiştirir. Personelin kodu yoktur.
- İletişim bilgileri (telefon, adres, ülke) yalnız müşteri için zorunludur; personelde yalnız ad soyad zorunlu.
- Veritabanı şeması değiştiğinde mutlaka `types/database.types.ts` dosyasını yeniden üret ve sorgularda bu tipleri kullan.
- Doğrudan bileşen içinden `supabase.from(...)` çağrısı yapma; tüm veri erişimini `services/` altındaki fonksiyonlara izole et.
- Büyük veri listelerinde sayfalama (`.range(from, to)`) olmadan sorgu atma.

- Yetki izin tabanlıdır: `roles` / `permissions` / `role_permissions`. Sistem rolleri `customer`, `sales_rep`, `admin` (admin her izne sahip, değiştirilemez). Kodda rol adı yerine izin kontrol et: istemcide `useSession().can('orders.update_status')`, veritabanında `has_permission('...')`. Onaysız kullanıcının izni yoktur. İzin anahtarları `services/roles.ts` içindeki `PERMISSIONS`.
- Siteden yalnız müşteri kayıt olur; personel hesabını yönetici Yönetim > Üyeler > Personel ekle ile açar (`supabase/functions/admin-create-user`, service role yalnız sunucuda).
- Satış temsilcisi yalnız kendisine atanmış (`profiles.sales_rep_id`) müşterileri görür ve onlar adına `place_order_for_customer` ile sipariş verir; siparişi giren `orders.created_by`'da tutulur. Bekleyen siparişler `/approvals` ("Onayınızda bekleyen siparişler"), menü rozetleri `my_notifications()`. Yeni bir yetki kuralı eklerken `supabase/tests/rls_test.sql`'e test ekle ve migration'ı önce yerel PostgreSQL'de (`supabase/tests/supabase_shim.sql`) çalıştır.
- Sipariş yalnız müşteri hesabı adına verilir (yönetici ve temsilci kendi adına veremez; temsilci müşterisi adına `place_order_for_customer`).
- Sipariş akışı basittir: müşterinin verdiği sipariş "Onay bekliyor" başlar ve temsilcisinin `/approvals` ekranına düşer; temsilci `set_order_status` ile yalnız onaylar veya iptal eder (karar kesin, iptalde stok geri döner). Temsilcinin müşteri adına aldığı sipariş doğrudan "Onaylandı" olur. Yönetici durumu değiştirmez; `orders_guard_status` doğrudan UPDATE'i engeller. Durum değişikliği talebi / yönetici onayı akışı kaldırıldı, geri ekleme. Onay son adımdır: kargo / teslim durumu (`shipped`, `delivered`) yok, sevkiyat takibi ekleme.
- Temsilci iskontosu: yönetici her temsilcinin azami iskonto oranını tanımlar (`profiles.max_discount_pct`, Panel ve personel > Personel). Temsilci bekleyen siparişi onaylarken ürün bazında ve / veya fatura altı iskonto uygular (`confirm_order_with_discounts`; kalemde `list_price` / `discount_pct`, siparişte `discount_pct`). Her ürün iskontosu, fatura altı iskonto ve toplam etkin iskonto limiti aşmamalı; aşan sipariş "Yönetici onayında" (`awaiting_approval`) bekler, `orders.approve_discounts` izniyle `decide_discount_approval` onaylar (onaylı) veya reddeder (iskonto sıfırlanır, temsilciye döner). İstemcideki anlık önizleme `previewDiscounts` veritabanıyla aynı hesabı yapar.
- Sipariş verisi değişen her işlemden sonra `bumpOrdersVersion()` çağır; bildirim sayaçları ve sipariş listeleri buna bağlıdır.
- Excel ile içe / dışa aktarım: avatar menüsü > Excel ile aktarım (`/manage/data`). Ayrıştırma ve yazma `services/dataTransfer.ts` (kütüphaneden bağımsız, test edilir); dosya seçme / indirme yalnız web'de `components/admin/DataTransfer.web.tsx` (`read-excel-file`, `write-excel-file`, sürümleri sabit). Ürün stok koduyla, kategori adresle, müşteri müşteri koduyla eşleşir; Excel ile kayıt silinmez ve müşteri hesabı açılmaz.
- Kategoriler Yönetim > Kategoriler'den görselli eklenir / düzenlenir / silinir (görsel Storage `product-images/categories/`); ürünü olan kategori silinmez. Yönetimde ürünler de kategoriler gibi küçük görselli satır listesidir.
- Ürün yönetimi: Yönetim > Ürünler ızgarası ve `app/admin/products/[id].tsx` (`new` = yeni ürün). Veri erişimi `services/adminProducts.ts`; görseller Storage `product-images` alanına yüklenir (okuma herkese açık, yazma yalnız yönetici). Ürün adresi (slug) ad + stok kodundan `slugify` ile üretilir. Ürün silinmez (sipariş geçmişi bağlı); yayından kaldırılır.
- Popüler kategoriler `popular_categories()` ile gelir (yönetici sabitledikleri önce, sonra satış); satış rakamlarını herkese açık fonksiyonlardan döndürme.
- Tetikleyici (trigger) fonksiyonlarının API'den çağrılmasını `revoke execute ... from public, anon, authenticated` ile kapat.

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
- Tüm veritabanı tablolarında **Row Level Security (RLS)** politikalarını aktif et; kullanıcıların kendi rol / onay / müşteri kodu alanlarını istemciden değiştirmesini veritabanında engelle.
- Supabase oturum jetonlarını mobil cihazlarda `expo-secure-store`, web'de güvenli depolama adaptörü ile sakla.
- Ortam değişkenlerinde yalnızca `EXPO_PUBLIC_SUPABASE_URL` ve `EXPO_PUBLIC_SUPABASE_ANON_KEY` anahtarlarını istemci tarafında kullan; `SERVICE_ROLE_KEY` anahtarını asla istemci koduna veya repoya ekleme.

# Dikkat Edilecekler (Gotchas)
- Sekme ve yığın ekranlarının arka planı opak olmalı (`components/layout/sceneStyle.ts`). Şeffaf yapılırsa menüden sayfa değiştirince önceki sayfalar alttan görünür.
- Grafiklerde renkleri `chart-*` token'larından al; yeni grafik rengi eklemeden önce dataviz doğrulayıcısıyla açık ve koyu temada kontrol et.
- Web'de çalışan bazı kütüphaneler (doğrudan `window` veya `document` erişimi olanlar) iOS/Android derlemesini kırar; paket eklerken Expo ve React Native Web uyumluluğunu kontrol et.
- NativeWind v4+ kullanırken `global.css` ve `metro.config.js` yapılandırmalarının bozulmamasına dikkat et; web ve mobil stil derlemelerini her büyük UI değişikliğinde test et.
- Tema seçimi (Sistem / Açık / Koyu) `hooks/useTheme.tsx` ile yapılır: kökte NativeWind `vars()` ile CSS değişkenleri değiştirilir. Renge ihtiyaç duyan yerlerde RN `useColorScheme` yerine `useColors()` / `useTheme()` kullan, yoksa kullanıcının seçimi yok sayılır.
- `tailwind.config.js` içinde `darkMode: 'class'` kalmalı. `'media'` yapılırsa web geliştirme sunucusunda "Cannot manually set color scheme, as dark mode is type 'media'" hatası çıkar. Koyu tema yine sistem ayarını izler, çünkü renkler `global.css`'teki `@media (prefers-color-scheme: dark)` değişkenlerinden gelir.
- Yeni bir native modül eklendiğinde Expo Go yerine Development Build (`npx expo prebuild`) gerekeceğini unutma.
