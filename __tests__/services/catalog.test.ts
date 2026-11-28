import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
jest.mock('@/services/supabase', () => ({ supabase: { from: (...args: unknown[]) => mockFrom(...args) } }));

import { getPrices, listCategories, listProducts, pageRange, sanitizeSearch } from '@/services/catalog';

beforeEach(() => mockFrom.mockReset());

describe('pageRange', () => {
  it('sayfa numarasını range aralığına çevirir', () => {
    expect(pageRange(0, 20)).toEqual([0, 19]);
    expect(pageRange(2, 20)).toEqual([40, 59]);
    expect(pageRange(-3, 10)).toEqual([0, 9]);
  });
});

describe('sanitizeSearch', () => {
  it('PostgREST filtresini bozabilecek karakterleri temizler', () => {
    expect(sanitizeSearch('a,b(c)%_*')).toBe('a b c');
  });
});

describe('listCategories', () => {
  it('kategorileri sıralı ve sayfalı ister', async () => {
    const q = createQueryMock({ data: [{ id: '1' }], error: null });
    mockFrom.mockReturnValue(q.builder);
    await expect(listCategories()).resolves.toEqual([{ id: '1' }]);
    expect(mockFrom).toHaveBeenCalledWith('categories');
    expect(q.calls.map((c) => c[0])).toEqual(['select', 'order', 'range']);
  });

  it('hata durumunda ServiceError fırlatır', async () => {
    mockFrom.mockReturnValue(createQueryMock({ data: null, error: { message: 'boom' } }).builder);
    await expect(listCategories()).rejects.toThrow('boom');
  });
});

describe('listProducts', () => {
  it('her zaman range ile sayfalı sorgu atar ve hasMore hesaplar', async () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ id: String(i) }));
    const q = createQueryMock({ data: items, error: null, count: 100 });
    mockFrom.mockReturnValue(q.builder);
    const page = await listProducts({ page: 1, pageSize: 20, categoryId: 'cat', search: 'kalem' });
    expect(q.calls).toEqual(
      expect.arrayContaining([
        ['range', [20, 39]],
        ['eq', ['category_id', 'cat']],
        ['or', ['name.ilike.%kalem%,sku.ilike.%kalem%']],
      ]),
    );
    expect(page).toMatchObject({ total: 100, hasMore: true, page: 1 });
  });

  it('son sayfada hasMore false olur', async () => {
    mockFrom.mockReturnValue(createQueryMock({ data: [{ id: 'x' }], error: null, count: 81 }).builder);
    const page = await listProducts({ page: 4, pageSize: 20 });
    expect(page.hasMore).toBe(false);
  });
});

describe('getPrices', () => {
  it('giriş yapmamış kullanıcı için istek atmaz', async () => {
    await expect(getPrices(['a'], false)).resolves.toEqual({});
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('fiyatları ürün kimliğine göre eşler', async () => {
    mockFrom.mockReturnValue(
      createQueryMock({ data: [{ product_id: 'a', price: '12.50', currency: 'TRY' }], error: null }).builder,
    );
    await expect(getPrices(['a', 'a'], true)).resolves.toEqual({ a: { price: 12.5, currency: 'TRY' } });
    expect(mockFrom).toHaveBeenCalledWith('product_prices');
  });
});
