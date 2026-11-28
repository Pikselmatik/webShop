// 10 kategori x 10 ürün örnek veri üretir -> supabase/seed.sql
// Kullanım: node scripts/generate-seed.mjs
// Görseller picsum.photos üzerinden yer tutucu (dummy) görsellerdir.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const catalog = [
  {
    slug: 'ofis-malzemeleri', name: 'Ofis Malzemeleri', sku: 'OFS',
    description: 'Ofisinizin günlük ihtiyaçları için temel malzemeler.',
    products: [
      ['A4 Fotokopi Kağıdı 80 gr (500 yaprak)', 'paket', 189.9],
      ['Zımba Makinesi No:10', 'adet', 145],
      ['Zımba Teli No:10 (1000 adet)', 'kutu', 24.5],
      ['Plastik Klasör Geniş', 'adet', 59.9],
      ['Delgeç 30 Yaprak', 'adet', 210],
      ['Yapışkanlı Not Kağıdı 76x76', 'paket', 39.9],
      ['Masaüstü Evrak Rafı 3 Katlı', 'adet', 329],
      ['Ataş No:3 (100 adet)', 'kutu', 18.5],
      ['Şeffaf Poşet Dosya (100 adet)', 'paket', 119],
      ['Kağıt Giyotin A4', 'adet', 1249],
    ],
  },
  {
    slug: 'kirtasiye', name: 'Kırtasiye', sku: 'KRT',
    description: 'Kalemden deftere tüm kırtasiye ürünleri.',
    products: [
      ['Tükenmez Kalem Mavi (50 adet)', 'kutu', 349],
      ['Kurşun Kalem HB (12 adet)', 'kutu', 79.9],
      ['Spiralli Defter A4 Kareli', 'adet', 64.9],
      ['Fosforlu Kalem Seti (6 renk)', 'set', 99.9],
      ['Silgi Beyaz (20 adet)', 'kutu', 89],
      ['Permanent Markör Siyah (12 adet)', 'kutu', 219],
      ['Beyaz Tahta Kalemi Seti (4 renk)', 'set', 109],
      ['Sıvı Yapıştırıcı 50 ml', 'adet', 34.9],
      ['Makas 21 cm', 'adet', 74.9],
      ['Cetvel 30 cm Şeffaf', 'adet', 19.9],
    ],
  },
  {
    slug: 'elektronik', name: 'Elektronik', sku: 'ELK',
    description: 'İş yeriniz için bilgisayar çevre birimleri ve aksesuarlar.',
    products: [
      ['Kablosuz Mouse', 'adet', 389],
      ['Kablosuz Klavye Türkçe Q', 'adet', 749],
      ['USB-C Hub 7 Port', 'adet', 1199],
      ['27" IPS Monitör', 'adet', 6999],
      ['Laptop Standı Alüminyum', 'adet', 649],
      ['Kulak Üstü Kulaklık Mikrofonlu', 'adet', 1290],
      ['Web Kamerası 1080p', 'adet', 1490],
      ['Harici SSD 1 TB', 'adet', 2899],
      ['Akım Korumalı Priz 6\'lı', 'adet', 459],
      ['HDMI Kablo 2 m', 'adet', 149],
    ],
  },
  {
    slug: 'temizlik-urunleri', name: 'Temizlik Ürünleri', sku: 'TMZ',
    description: 'Profesyonel ve günlük temizlik ihtiyaçları.',
    products: [
      ['Yüzey Temizleyici 5 L', 'bidon', 249],
      ['Sıvı El Sabunu 5 L', 'bidon', 219],
      ['Çamaşır Suyu 4 L', 'bidon', 119],
      ['Cam Temizleyici 1 L', 'adet', 69.9],
      ['Bulaşık Deterjanı 5 L', 'bidon', 289],
      ['Mikrofiber Bez (10 adet)', 'paket', 179],
      ['Çöp Torbası Jumbo (10 rulo)', 'koli', 399],
      ['Islak Mop Seti', 'set', 549],
      ['Dezenfektan 1 L', 'adet', 129],
      ['Tuvalet Kağıdı (32 rulo)', 'koli', 459],
    ],
  },
  {
    slug: 'ambalaj', name: 'Ambalaj', sku: 'AMB',
    description: 'Kargo ve depolama için ambalaj malzemeleri.',
    products: [
      ['Koli 40x30x30 (20 adet)', 'paket', 449],
      ['Koli Bandı Şeffaf 45 mm (6 adet)', 'paket', 129],
      ['Balonlu Naylon 100 cm x 50 m', 'rulo', 389],
      ['Streç Film 50 cm', 'rulo', 279],
      ['Kraft Kağıt Rulo 70 cm', 'rulo', 319],
      ['Kargo Poşeti 30x40 (100 adet)', 'paket', 239],
      ['Koli Bandı Makinesi', 'adet', 189],
      ['Etiket A4 (100 yaprak)', 'paket', 299],
      ['Köpük Dolgu Malzemesi 50 L', 'çuval', 159],
      ['Plastik Çember Seti', 'set', 699],
    ],
  },
  {
    slug: 'hirdavat', name: 'Hırdavat', sku: 'HRD',
    description: 'El aletleri, bağlantı elemanları ve hırdavat ürünleri.',
    products: [
      ['Akülü Matkap 18V', 'adet', 3299],
      ['Tornavida Seti 12 Parça', 'set', 449],
      ['Çekiç 500 gr', 'adet', 249],
      ['Şerit Metre 5 m', 'adet', 129],
      ['Vida Seti 500 Parça', 'set', 349],
      ['Pense 8"', 'adet', 219],
      ['Su Terazisi 60 cm', 'adet', 289],
      ['Maket Bıçağı Profesyonel', 'adet', 89],
      ['Silikon Tabancası', 'adet', 159],
      ['Takım Çantası 3 Gözlü', 'adet', 799],
    ],
  },
  {
    slug: 'mutfak-ve-ikram', name: 'Mutfak ve İkram', sku: 'MTF',
    description: 'Ofis mutfağı ve misafir ikramı için ürünler.',
    products: [
      ['Türk Kahvesi 1 kg', 'paket', 649],
      ['Filtre Kahve 1 kg', 'paket', 749],
      ['Siyah Çay 1 kg', 'paket', 329],
      ['Kesme Şeker 1 kg', 'paket', 69.9],
      ['Karton Bardak 180 cc (1000 adet)', 'koli', 549],
      ['Plastik Karıştırıcı (1000 adet)', 'paket', 89],
      ['Peçete (12 paket)', 'koli', 199],
      ['Kettle 1.7 L', 'adet', 899],
      ['Su Sebili Damacana Pompası', 'adet', 249],
      ['Porselen Kupa (6 adet)', 'set', 459],
    ],
  },
  {
    slug: 'ofis-mobilyasi', name: 'Ofis Mobilyası', sku: 'MOB',
    description: 'Ergonomik ve dayanıklı ofis mobilyaları.',
    products: [
      ['Ergonomik Ofis Koltuğu', 'adet', 5499],
      ['Çalışma Masası 140x70', 'adet', 4299],
      ['Toplantı Sandalyesi', 'adet', 1899],
      ['Kilitli Dosya Dolabı', 'adet', 3699],
      ['Ayaklı Askılık', 'adet', 749],
      ['Masa Altı Keson 3 Çekmeceli', 'adet', 2299],
      ['Kitaplık 5 Raflı', 'adet', 2599],
      ['Toplantı Masası 240x100', 'adet', 9999],
      ['Ayak Dayama Aparatı', 'adet', 549],
      ['Masa Lambası LED', 'adet', 699],
    ],
  },
  {
    slug: 'is-guvenligi', name: 'İş Güvenliği', sku: 'ISG',
    description: 'Çalışan güvenliği için koruyucu ekipmanlar.',
    products: [
      ['Baret Beyaz', 'adet', 189],
      ['İş Eldiveni Nitril (12 çift)', 'paket', 299],
      ['Koruyucu Gözlük', 'adet', 99],
      ['Reflektörlü Yelek', 'adet', 119],
      ['Çelik Burunlu İş Ayakkabısı', 'çift', 1499],
      ['Kulak Tıkacı (200 çift)', 'kutu', 459],
      ['Toz Maskesi FFP2 (20 adet)', 'kutu', 349],
      ['İlk Yardım Çantası', 'adet', 649],
      ['Yangın Söndürücü 6 kg', 'adet', 1199],
      ['Uyarı Şeridi 100 m', 'rulo', 89],
    ],
  },
  {
    slug: 'aydinlatma', name: 'Aydınlatma', sku: 'AYD',
    description: 'İç ve dış mekan aydınlatma çözümleri.',
    products: [
      ['LED Ampul 9W E27 (10 adet)', 'paket', 399],
      ['LED Panel 60x60 40W', 'adet', 749],
      ['LED Projektör 50W', 'adet', 589],
      ['Şerit LED 5 m', 'rulo', 349],
      ['Acil Durum Aydınlatması', 'adet', 459],
      ['Hareket Sensörlü Armatür', 'adet', 389],
      ['Floresan Tüp LED 120 cm', 'adet', 159],
      ['Duvar Aplik Lambası', 'adet', 529],
      ['Şarjlı El Feneri', 'adet', 279],
      ['Sarkıt Avize Endüstriyel', 'adet', 1349],
    ],
  },
];

const trMap = { ç: 'c', ğ: 'g', ı: 'i', İ: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', Ö: 'o', Ş: 's', Ü: 'u' };
export function slugify(text) {
  return text
    .replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => trMap[c])
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const IMAGE_BASE = 'https://picsum.photos/seed/';

export function buildSeed() {
  const cats = catalog.map(
    (cat, ci) => `  (${q(cat.slug)}, ${q(cat.name)}, ${q(cat.description)}, ${ci + 1})`,
  );
  const rows = [];
  catalog.forEach((cat) => {
    cat.products.forEach(([name, unit, price], pi) => {
      const sku = `${cat.sku}-${String(pi + 1).padStart(3, '0')}`;
      const slug = `${slugify(name)}-${sku.toLowerCase()}`;
      const stock = 20 + ((pi * 37 + cat.sku.charCodeAt(0)) % 480);
      rows.push(`  (${q(cat.slug)}, ${q(sku)}, ${q(slug)}, ${q(name)}, ${q(unit)}, ${price.toFixed(2)}, ${stock})`);
    });
  });
  return `-- Bu dosya scripts/generate-seed.mjs tarafından üretilir. Elle düzenlemeyin.
-- 10 kategori, 100 ürün, 100 fiyat. Görseller picsum.photos yer tutucularıdır.
begin;

insert into public.categories (slug, name, description, image_url, sort_order)
select slug, name, description, ${q(IMAGE_BASE)} || slug || '/600/600', sort_order
from (values
${cats.join(',\n')}
) as c(slug, name, description, sort_order)
on conflict (slug) do nothing;

create temporary table seed_products (category_slug text, sku text, slug text, name text, unit text, price numeric, stock int) on commit drop;
insert into seed_products values
${rows.join(',\n')};

insert into public.products (category_id, sku, slug, name, description, unit, image_url, stock)
select c.id, s.sku, s.slug, s.name,
  s.name || '. ' || c.name || ' kategorisinde, iş yerleri için toptan satışa uygun ürün. Satış birimi: ' || s.unit || '.',
  s.unit, ${q(IMAGE_BASE)} || s.slug || '/600/600', s.stock
from seed_products s join public.categories c on c.slug = s.category_slug
on conflict (sku) do nothing;

insert into public.product_prices (product_id, price)
select p.id, s.price from seed_products s join public.products p on p.sku = s.sku
on conflict (product_id) do nothing;

commit;
`;
}

export { catalog };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = new URL('../supabase/seed.sql', import.meta.url);
  writeFileSync(out, buildSeed());
  const total = catalog.reduce((n, c) => n + c.products.length, 0);
  console.log(`seed.sql yazıldı: ${catalog.length} kategori, ${total} ürün`);
}
