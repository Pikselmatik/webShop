import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
jest.mock('@/services/supabase', () => ({ supabase: { from: (...a: unknown[]) => mockFrom(...a) } }));

import { createCategory, deleteCategory, updateCategory } from '@/services/adminProducts';

beforeEach(() => mockFrom.mockReset());

describe('kategori yönetimi', () => {
  it('yeni kategoriyi addan üretilen adresle sona ekler', async () => {
    const last = createQueryMock({ data: { sort_order: 4 }, error: null });
    const insert = createQueryMock({ data: { id: 'c9' }, error: null });
    mockFrom.mockReturnValueOnce(last.builder).mockReturnValueOnce(insert.builder);
    await expect(createCategory({ name: ' Ofis Ürünleri ', description: '' })).resolves.toBe('c9');
    expect(insert.calls[0]).toEqual(['insert', [{ name: 'Ofis Ürünleri', description: '', image_url: null, slug: 'ofis-urunleri', sort_order: 5 }]]);
  });

  it('aynı adresli kategoriyi ve kısa adı Türkçe hatayla reddeder', async () => {
    const last = createQueryMock({ data: null, error: null });
    const dup = createQueryMock({ data: null, error: { code: '23505', message: 'duplicate' } });
    mockFrom.mockReturnValueOnce(last.builder).mockReturnValueOnce(dup.builder);
    await expect(createCategory({ name: 'Kırtasiye' })).rejects.toThrow('zaten var');
    await expect(updateCategory('c1', { name: 'K' })).rejects.toThrow();
  });

  it('ürünü olan kategori silinmez', async () => {
    mockFrom.mockReturnValueOnce(createQueryMock({ data: null, error: { code: '23503', message: 'fk' } }).builder);
    await expect(deleteCategory('c1')).rejects.toThrow('ürün var');
    const ok = createQueryMock({ data: null, error: null });
    mockFrom.mockReturnValueOnce(ok.builder);
    await deleteCategory('c2');
    expect(ok.calls).toEqual([['delete', []], ['eq', ['id', 'c2']]]);
  });
});
