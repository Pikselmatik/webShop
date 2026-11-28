import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
const mockUpload = jest.fn();
jest.mock('@/services/supabase', () => ({
  supabase: {
    from: (...a: unknown[]) => mockFrom(...a),
    storage: {
      from: () => ({
        upload: (...a: unknown[]) => mockUpload(...a),
        getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn.example/${path}` } }),
      }),
    },
  },
}));

import { getProductForEdit, productFormSchema, saveProduct, slugify, uploadProductImage } from '@/services/adminProducts';

const valid = {
  name: 'Tükenmez Kalem Mavi',
  sku: 'krt-099',
  category_id: '11111111-1111-4111-8111-111111111111',
  unit: 'kutu',
  description: '',
  price: '49,9'.replace(',', '.'),
  stock: '12',
  is_active: true,
  image_url: '',
};

beforeEach(() => {
  mockFrom.mockReset();
  mockUpload.mockReset();
});

describe('slugify', () => {
  it('Türkçe karakterleri dönüştürür, seed ile aynı biçimi üretir', () => {
    expect(slugify('27" IPS Monitör', 'ELK-004')).toBe('27-ips-monitor-elk-004');
    expect(slugify('Çelik Burunlu İş Ayakkabısı', 'ISG-001')).toBe('celik-burunlu-is-ayakkabisi-isg-001');
    expect(slugify('  Şişe  Ğ ü ', '')).toBe('sise-g-u');
  });
});

describe('productFormSchema', () => {
  it('formu temizler: SKU büyük harf, sayılar, boş görsel null', () => {
    const v = productFormSchema.parse(valid);
    expect(v).toMatchObject({ sku: 'KRT-099', price: 49.9, stock: 12, image_url: null });
  });

  it('boş fiyat ve stoğu 0 saymaz', () => {
    const r = productFormSchema.safeParse({ ...valid, price: '', stock: ' ' });
    expect(r.success).toBe(false);
    const msgs = r.success ? [] : r.error.issues.map((i) => i.message);
    expect(msgs).toEqual(expect.arrayContaining(['Fiyat zorunludur', 'Stok zorunludur']));
  });

  it('hatalı alanları yakalar', () => {
    const r = productFormSchema.safeParse({ ...valid, name: 'a', sku: 'boş luk', price: '-1', stock: '1.5', category_id: '', image_url: 'ftp://x' });
    expect(r.success).toBe(false);
    const paths = r.success ? [] : r.error.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(['name', 'sku', 'price', 'stock', 'category_id', 'image_url']));
  });
});

describe('saveProduct', () => {
  it('yeni ürün ekler ve fiyatını kaydeder', async () => {
    const insert = createQueryMock({ data: { id: 'p-new' }, error: null });
    const price = createQueryMock({ data: null, error: null });
    mockFrom.mockImplementation((t: string) => (t === 'products' ? insert.builder : price.builder));
    const id = await saveProduct(null, productFormSchema.parse(valid));
    expect(id).toBe('p-new');
    const row = insert.calls.find(([m]) => m === 'insert')?.[1][0] as Record<string, unknown>;
    expect(row).toMatchObject({ slug: 'tukenmez-kalem-mavi-krt-099', sku: 'KRT-099', stock: 12 });
    expect(price.calls).toEqual([['upsert', [{ product_id: 'p-new', price: 49.9 }]]]);
  });

  it('mevcut ürünü günceller', async () => {
    const q = createQueryMock({ data: null, error: null });
    mockFrom.mockReturnValue(q.builder);
    await saveProduct('p1', productFormSchema.parse(valid));
    expect(q.calls).toEqual(expect.arrayContaining([['eq', ['id', 'p1']]]));
    expect(q.calls.some(([m]) => m === 'update')).toBe(true);
  });

  it('aynı stok kodunda anlaşılır hata verir', async () => {
    const q = createQueryMock({ data: null, error: { code: '23505', message: 'duplicate key' } });
    mockFrom.mockReturnValue(q.builder);
    await expect(saveProduct(null, productFormSchema.parse(valid))).rejects.toThrow('başka bir üründe kullanılıyor');
  });
});

describe('getProductForEdit', () => {
  it('fiyatı tek sayıya indirger', async () => {
    const q = createQueryMock({ data: { id: 'p1', name: 'X', price: { price: '12.50' } }, error: null });
    mockFrom.mockReturnValue(q.builder);
    await expect(getProductForEdit('p1')).resolves.toMatchObject({ id: 'p1', price: 12.5 });
  });
});

describe('uploadProductImage', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('görseli yükler ve genel adresini döndürür', async () => {
    global.fetch = jest.fn().mockResolvedValue({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(1000)) });
    mockUpload.mockResolvedValue({ error: null });
    const url = await uploadProductImage('file:///a.png', 'image/png');
    expect(url).toMatch(/^https:\/\/cdn\.example\/products\/.+\.png$/);
    expect(mockUpload.mock.calls[0]?.[2]).toEqual({ contentType: 'image/png', upsert: false });
  });

  it('5 MB üstünü reddeder', async () => {
    global.fetch = jest.fn().mockResolvedValue({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(6 * 1024 * 1024)) });
    await expect(uploadProductImage('file:///b.jpg', 'image/jpeg')).rejects.toThrow('5 MB');
    expect(mockUpload).not.toHaveBeenCalled();
  });
});
