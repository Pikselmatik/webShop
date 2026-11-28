import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
jest.mock('@/services/supabase', () => ({ supabase: { from: (...a: unknown[]) => mockFrom(...a) } }));

import {
  cellBool,
  cellNumber,
  exportRows,
  importCustomers,
  importProducts,
  parseCategories,
  parseCustomers,
  parseProducts,
} from '@/services/dataTransfer';

beforeEach(() => mockFrom.mockReset());

describe('hücre dönüşümleri', () => {
  it('Türkçe sayı ve evet/hayır biçimlerini okur', () => {
    expect(cellNumber('1.234,50')).toBe(1234.5);
    expect(cellNumber('12.5')).toBe(12.5);
    expect(cellNumber(7)).toBe(7);
    expect(cellNumber('')).toBeUndefined();
    expect(cellNumber('abc')).toBeNaN();
    expect(cellBool('Evet')).toBe(true);
    expect(cellBool('HAYIR')).toBe(false);
    expect(cellBool('')).toBeUndefined();
  });
});

describe('parseProducts', () => {
  const head = ['Stok kodu', 'Ad', 'Kategori', 'Birim', 'Açıklama', 'Fiyat', 'Stok', 'Yayında'];

  it('geçerli satırları alır, hatalıları satır numarasıyla bildirir, boş satırı atlar', () => {
    const r = parseProducts([
      head,
      ['KRT-1', 'Kalem', 'Kırtasiye', 'adet', '', '12,5', 10, 'Evet'],
      [null, null, null, null, null, null, null, null],
      ['KRT-2', 'Defter', 'Kırtasiye', '', '', 'x', '', ''],
      ['KRT-1', 'Kopya', 'Kırtasiye', '', '', '', '', ''],
      ['KRT-3', 'Silgi', 'Kırtasiye', '', '', '', '', 'belki'],
    ]);
    expect(r.rows).toEqual([
      { sku: 'KRT-1', name: 'Kalem', category: 'Kırtasiye', unit: 'adet', price: 12.5, stock: 10, is_active: true },
    ]);
    expect(r.errors.map((e) => e.row)).toEqual([4, 5, 6]);
    expect(r.errors[0]?.message).toBe('Fiyat sayı olmalı');
  });

  it('başlıkları büyük/küçük harf ve boşluktan bağımsız eşler; zorunlu başlık yoksa hata verir', () => {
    expect(parseProducts([['  stok KODU ', 'ad', 'kategori'], ['A', 'Ürün', 'K']]).rows).toHaveLength(1);
    expect(() => parseProducts([['Ad', 'Fiyat']])).toThrow('Stok kodu');
  });
});

describe('parseCategories / parseCustomers', () => {
  it('kategori adresini addan üretir', () => {
    const r = parseCategories([['Adres', 'Ad', 'Açıklama', 'Sıra'], ['', 'Ofis Ürünleri', '', 3]]);
    expect(r.rows).toEqual([{ slug: 'ofis-urunleri', name: 'Ofis Ürünleri', sort_order: 3 }]);
  });

  it('müşteri satırında boş hücreler değiştirilmez, vergi numarası doğrulanır', () => {
    const head = ['Müşteri kodu', 'Ad soyad', 'Telefon', 'Adres', 'Ülke', 'Vergi numarası', 'Vergi dairesi'];
    const r = parseCustomers([head, ['C-1001', '', '', 'Yeni adres', '', 1234567890, 'Kadıköy'], ['C-1002', '', '', '', '', '12', '']]);
    expect(r.rows).toEqual([{ account_code: 'C-1001', address: 'Yeni adres', tax_number: '1234567890', tax_office: 'Kadıköy' }]);
    expect(r.errors).toEqual([{ row: 3, message: 'Vergi numarası 10 veya 11 haneli olmalıdır' }]);
  });
});

describe('import / export', () => {
  it('ürünleri stok koduna göre günceller ya da ekler; fiyatları kaydeder; bilinmeyen kategoriyi bildirir', async () => {
    const cats = createQueryMock({ data: [{ id: 'c1', slug: 'kirtasiye', name: 'Kırtasiye' }], error: null });
    const existing = createQueryMock({ data: [{ id: 'p1', sku: 'KRT-1' }], error: null });
    const insert = createQueryMock({ data: [{ id: 'p2', sku: 'KRT-2' }], error: null });
    const update = createQueryMock({ data: null, error: null });
    const prices = createQueryMock({ data: null, error: null });
    mockFrom
      .mockReturnValueOnce(cats.builder)
      .mockReturnValueOnce(existing.builder)
      .mockReturnValueOnce(insert.builder)
      .mockReturnValueOnce(update.builder)
      .mockReturnValueOnce(prices.builder);

    const r = await importProducts([
      { sku: 'KRT-1', name: 'Kalem', category: 'kırtasiye', stock: 5 },
      { sku: 'KRT-2', name: 'Defter', category: 'Kirtasiye', price: 20 },
      { sku: 'X-1', name: 'Yok', category: 'Bilinmeyen' },
    ]);
    expect(r).toEqual({ created: 1, updated: 1, errors: [{ row: 0, message: 'X-1: "Bilinmeyen" kategorisi bulunamadı' }] });
    expect(insert.calls[0]).toEqual([
      'insert',
      [[{ sku: 'KRT-2', name: 'Defter', slug: 'defter-krt-2', category_id: 'c1' }]],
    ]);
    // Boş bırakılan alanlar (fiyat, birim...) güncellemede gönderilmez.
    expect(update.calls[0]).toEqual(['update', [{ name: 'Kalem', slug: 'kalem-krt-1', category_id: 'c1', stock: 5 }]]);
    expect(prices.calls[0]).toEqual(['upsert', [[{ product_id: 'p2', price: 20 }]]]);
  });

  it('müşteri bilgilerini koda göre günceller; olmayan müşteriyi eklemez', async () => {
    const existing = createQueryMock({ data: [{ id: 'u1', account_code: 'C-1001' }], error: null });
    const update = createQueryMock({ data: null, error: null });
    mockFrom.mockReturnValueOnce(existing.builder).mockReturnValueOnce(update.builder);
    const r = await importCustomers([
      { account_code: 'C-1001', address: 'Yeni' },
      { account_code: 'C-9999', address: 'x' },
    ]);
    expect(r.updated).toBe(1);
    expect(r.errors[0]?.message).toContain('C-9999');
    expect(update.calls[0]).toEqual(['update', [{ address: 'Yeni' }]]);
  });

  it('kategorileri başlık satırıyla dışa aktarır', async () => {
    const q = createQueryMock({ data: [{ slug: 'k', name: 'K', description: '', sort_order: 1 }], error: null });
    mockFrom.mockReturnValue(q.builder);
    await expect(exportRows('categories')).resolves.toEqual([
      ['Adres', 'Ad', 'Açıklama', 'Sıra'],
      ['k', 'K', '', 1],
    ]);
  });
});
