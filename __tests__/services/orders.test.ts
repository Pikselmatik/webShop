import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/services/supabase', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a), rpc: (...a: unknown[]) => mockRpc(...a) },
}));

import { getOrder, listOrders, placeOrder, updateOrderStatus } from '@/services/orders';

beforeEach(() => {
  mockFrom.mockReset();
  mockRpc.mockReset();
});

describe('placeOrder', () => {
  it('place_order RPC çağrısını doğru parametrelerle yapar', async () => {
    mockRpc.mockResolvedValue({ data: 'order-1', error: null });
    await expect(placeOrder([{ productId: 'p1', quantity: 2 }], 'not')).resolves.toBe('order-1');
    expect(mockRpc).toHaveBeenCalledWith('place_order', {
      p_items: [{ product_id: 'p1', quantity: 2 }],
      p_note: 'not',
    });
  });

  it('boş sepette istek atmadan hata verir', async () => {
    await expect(placeOrder([])).rejects.toThrow('Sepet boş');
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('veritabanı hata mesajını kullanıcıya iletir', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '22023', message: 'Yetersiz stok: Kalem (mevcut 1)' } });
    await expect(placeOrder([{ productId: 'p1', quantity: 5 }])).rejects.toThrow('Yetersiz stok');
  });
});

describe('listOrders', () => {
  it('sayfalı ve duruma göre filtreli sorgu atar', async () => {
    const q = createQueryMock({ data: [], error: null, count: 0 });
    mockFrom.mockReturnValue(q.builder);
    await listOrders({ page: 1, pageSize: 10, status: 'pending' });
    expect(q.calls).toEqual(expect.arrayContaining([['range', [10, 19]], ['eq', ['status', 'pending']]]));
  });
});

describe('getOrder / updateOrderStatus', () => {
  it('sipariş kalemleriyle birlikte getirir', async () => {
    const q = createQueryMock({ data: { id: 'o1', items: [] }, error: null });
    mockFrom.mockReturnValue(q.builder);
    await expect(getOrder('o1')).resolves.toEqual({ id: 'o1', items: [] });
    expect(q.calls[0]).toEqual(['select', ['*, items:order_items(*)']]);
  });

  it('durumu günceller', async () => {
    const q = createQueryMock({ data: { id: 'o1', status: 'shipped' }, error: null });
    mockFrom.mockReturnValue(q.builder);
    await updateOrderStatus('o1', 'shipped');
    expect(q.calls[0]).toEqual(['update', [{ status: 'shipped' }]]);
  });
});
