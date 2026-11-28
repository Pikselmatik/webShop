import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/services/supabase', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a), rpc: (...a: unknown[]) => mockRpc(...a) },
}));

import {
  decideStatusRequest,
  getOrder,
  listOrders,
  listStatusRequests,
  placeOrder,
  requestStatusChange,
  setOrderStatus,
  statusEditMode,
} from '@/services/orders';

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
    expect(String(q.calls[0]?.[1][0])).toContain('items:order_items(*, product:products(slug, image_url))');
  });

  it('durumu set_order_status ile günceller (doğrudan UPDATE yok)', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await setOrderStatus('o1', 'shipped');
    expect(mockRpc).toHaveBeenCalledWith('set_order_status', { p_order_id: 'o1', p_status: 'shipped' });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('onay gerektiren değişiklikte veritabanı hatasını iletir', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Bu değişiklik için yönetici onayı gerekir; önce talep oluşturun' } });
    await expect(setOrderStatus('o1', 'shipped')).rejects.toThrow('yönetici onayı gerekir');
  });
});

describe('durum değişikliği talepleri', () => {
  it('gerekçesiz talep göndermez', async () => {
    await expect(requestStatusChange('o1', 'shipped', '  ')).rejects.toThrow('gerekçesini');
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('talep oluşturur ve yönetici karar verir', async () => {
    mockRpc.mockResolvedValue({ data: 'r1', error: null });
    await expect(requestStatusChange('o1', 'shipped', ' Yanlış girilmiş ')).resolves.toBe('r1');
    expect(mockRpc).toHaveBeenCalledWith('request_order_status_change', { p_order_id: 'o1', p_to_status: 'shipped', p_reason: 'Yanlış girilmiş' });
    await decideStatusRequest('r1', true);
    expect(mockRpc).toHaveBeenLastCalledWith('decide_order_status_request', { p_request_id: 'r1', p_approve: true });
  });

  it('talepleri duruma ve siparişe göre listeler', async () => {
    const q = createQueryMock({ data: [], error: null, count: 0 });
    mockFrom.mockReturnValue(q.builder);
    await listStatusRequests({ state: 'pending', orderId: 'o1' });
    expect(mockFrom).toHaveBeenCalledWith('order_status_requests');
    expect(q.calls).toEqual(expect.arrayContaining([['eq', ['state', 'pending']], ['eq', ['order_id', 'o1']], ['range', [0, 19]]]));
  });

  it('temsilcinin düzenleme modunu belirler', () => {
    expect(statusEditMode('pending', [])).toBe('free');
    expect(statusEditMode('delivered', [])).toBe('needs-request');
    expect(statusEditMode('delivered', [{ state: 'pending' }])).toBe('request-pending');
    expect(statusEditMode('delivered', [{ state: 'used' }, { state: 'approved' }])).toBe('approved');
    expect(statusEditMode('delivered', [{ state: 'rejected' }])).toBe('needs-request');
  });
});
