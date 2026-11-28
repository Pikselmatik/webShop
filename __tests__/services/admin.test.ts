import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/services/supabase', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a), rpc: (...a: unknown[]) => mockRpc(...a) },
}));

import { listCustomers, setCustomerApproval, updateProductPrice } from '@/services/admin';

beforeEach(() => {
  mockFrom.mockReset();
  mockRpc.mockReset();
});

describe('listCustomers', () => {
  it('müşterileri onay durumuna göre sayfalı listeler', async () => {
    const q = createQueryMock({ data: [{ id: 'u1' }], error: null, count: 1 });
    mockFrom.mockReturnValue(q.builder);
    const page = await listCustomers({ status: 'pending' });
    expect(mockFrom).toHaveBeenCalledWith('profiles');
    expect(q.calls).toEqual(
      expect.arrayContaining([
        ['eq', ['role', 'customer']],
        ['eq', ['approval_status', 'pending']],
        ['range', [0, 19]],
      ]),
    );
    expect(page.hasMore).toBe(false);
  });
});

describe('setCustomerApproval', () => {
  it('set_customer_approval RPC çağrısı yapar', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await setCustomerApproval('u1', 'approved');
    expect(mockRpc).toHaveBeenCalledWith('set_customer_approval', { p_user_id: 'u1', p_status: 'approved' });
  });

  it('yetki hatasını iletir', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Bu işlem için yönetici yetkisi gerekir' } });
    await expect(setCustomerApproval('u1', 'approved')).rejects.toThrow('yönetici yetkisi');
  });
});

describe('updateProductPrice', () => {
  it('negatif fiyatı reddeder', async () => {
    await expect(updateProductPrice('p1', -1)).rejects.toThrow('Geçerli bir fiyat');
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
