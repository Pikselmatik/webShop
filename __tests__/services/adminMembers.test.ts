import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
const mockRpc = jest.fn();
jest.mock('@/services/supabase', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a), rpc: (...a: unknown[]) => mockRpc(...a) },
}));

import {
  assignSalesRep,
  getCategoryStats,
  getDashboard,
  listMembers,
  percentChange,
  setCategoryFeatured,
  getMemberEmail,
  setDiscountLimit,
  setMemberRole,
  updateCustomerCard,
} from '@/services/admin';
import { listPopularCategories } from '@/services/catalog';
import { placeOrderForCustomer } from '@/services/orders';
import { isApprovedProfile, listMyCustomers } from '@/services/profile';

beforeEach(() => {
  mockFrom.mockReset();
  mockRpc.mockReset();
});

describe('listMembers', () => {
  it('rol, temsilci ve arama filtrelerini uygular; aramadaki özel karakterleri temizler', async () => {
    const q = createQueryMock({ data: [], error: null, count: 0 });
    mockFrom.mockReturnValue(q.builder);
    await listMembers({ role: 'customer', salesRepId: 'r1', search: 'Bayi,(x)', page: 1 });
    expect(q.calls).toEqual(
      expect.arrayContaining([
        ['eq', ['role', 'customer']],
        ['eq', ['sales_rep_id', 'r1']],
        ['range', [20, 39]],
        ['or', ['full_name.ilike.%Bayi  x%,phone.ilike.%Bayi  x%,account_code.ilike.%Bayi  x%']],
      ]),
    );
  });

  it('rol verilmezse tüm üyeleri listeler', async () => {
    const q = createQueryMock({ data: [], error: null, count: 0 });
    mockFrom.mockReturnValue(q.builder);
    await listMembers();
    expect(q.calls.some(([m, args]) => m === 'eq' && args[0] === 'role')).toBe(false);
  });
});

describe('setMemberRole / assignSalesRep / setCategoryFeatured', () => {
  it('personelin rolünü değiştirir; kimse müşteri yapılamaz (istek atılmaz)', async () => {
    const q = createQueryMock({ data: null, error: null });
    mockFrom.mockReturnValue(q.builder);
    await setMemberRole('u1', 'sales_rep');
    expect(q.calls.find(([m]) => m === 'update')?.[1][0]).toEqual({ role: 'sales_rep' });

    mockFrom.mockClear();
    await expect(setMemberRole('u1', 'customer')).rejects.toThrow('müşteri yapılamaz');
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('müşteri kartını müşteri koduyla günceller; kod çakışmasını Türkçe bildirir', async () => {
    const card = { full_name: 'Bayi', phone: '+905551112233', address: 'Adres', country: 'Türkiye', tax_number: '', tax_office: 'Kadıköy' };
    const q = createQueryMock({ data: null, error: null });
    mockFrom.mockReturnValue(q.builder);
    await updateCustomerCard('c1', { ...card, account_code: ' C-2001 ' });
    expect(q.calls.find(([m]) => m === 'update')?.[1][0]).toEqual({
      ...card,
      tax_number: null,
      account_code: 'C-2001',
    });

    await expect(updateCustomerCard('c1', { ...card, account_code: ' ' })).rejects.toThrow();
    const dup = createQueryMock({ data: null, error: { code: '23505', message: 'duplicate key' } });
    mockFrom.mockReturnValue(dup.builder);
    await expect(updateCustomerCard('c1', { ...card, account_code: 'C-1' })).rejects.toThrow('başka bir müşteride');
  });

  it('üyenin e-postasını member_email ile alır', async () => {
    mockRpc.mockResolvedValue({ data: 'a@b.co', error: null });
    await expect(getMemberEmail('u1')).resolves.toBe('a@b.co');
    expect(mockRpc).toHaveBeenCalledWith('member_email', { p_user_id: 'u1' });
  });

  it('temsilci atar ve atamayı kaldırır', async () => {
    const q = createQueryMock({ data: null, error: null });
    mockFrom.mockReturnValue(q.builder);
    await assignSalesRep('c1', 'r1');
    await assignSalesRep('c1', null);
    expect(q.calls.filter(([m]) => m === 'update').map(([, a]) => a[0])).toEqual([
      { sales_rep_id: 'r1' },
      { sales_rep_id: null },
    ]);
  });

  it('veritabanı kuralı hatasını kullanıcıya iletir', async () => {
    const q = createQueryMock({ data: null, error: { code: '22023', message: 'Atanan kişi satış temsilcisi değil' } });
    mockFrom.mockReturnValue(q.builder);
    await expect(assignSalesRep('c1', 'x')).rejects.toThrow('satış temsilcisi değil');
  });

  it('kategoriyi popüler sabitler', async () => {
    const q = createQueryMock({ data: null, error: null });
    mockFrom.mockReturnValue(q.builder);
    await setCategoryFeatured('k1', true);
    expect(mockFrom).toHaveBeenCalledWith('categories');
    expect(q.calls).toEqual(expect.arrayContaining([['update', [{ is_featured: true }]], ['eq', ['id', 'k1']]]));
  });
});

describe('panel ve istatistik', () => {
  const dashboard = {
    revenue_30d: '1500.50',
    revenue_prev_30d: 1000,
    orders_30d: 4,
    open_orders: 2,
    pending_orders: 1,
    pending_approvals: 3,
    customers: 12,
    sales_reps: 3,
    low_stock: 5,
    daily: [{ day: '2026-11-28', revenue: '100', orders: 1 }],
    top_products: [{ product_id: 'p1', name: 'Kalem', units: 10, revenue: '50' }],
    reps: [{ id: 'r1', full_name: 'Temsilci', customers: 4, revenue: 900, orders: 2 }],
  };

  it('panel verisini sayılara çevirerek doğrular', async () => {
    mockRpc.mockResolvedValue({ data: dashboard, error: null });
    const d = await getDashboard();
    expect(mockRpc).toHaveBeenCalledWith('admin_dashboard');
    expect(d.revenue_30d).toBe(1500.5);
    expect(d.daily[0]?.revenue).toBe(100);
  });

  it('beklenmeyen panel verisini reddeder', async () => {
    mockRpc.mockResolvedValue({ data: { revenue_30d: 1 }, error: null });
    await expect(getDashboard()).rejects.toThrow('Panel verisi okunamadı');
  });

  it('kategori istatistiğini kategori kimliğine göre eşler', async () => {
    mockRpc.mockResolvedValue({ data: [{ category_id: 'k1', units_sold: '7', revenue: '70.5', order_count: 2 }], error: null });
    expect(await getCategoryStats()).toEqual({ k1: { categoryId: 'k1', unitsSold: 7, revenue: 70.5, orderCount: 2 } });
  });

  it('dönemsel değişimi yüzde olarak hesaplar', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(10, 0)).toBeNull();
  });
});

describe('popüler kategoriler ve temsilci siparişi', () => {
  it('popular_categories RPC ile sınırlı liste alır', async () => {
    mockRpc.mockResolvedValue({ data: [{ id: 'k1' }], error: null });
    expect(await listPopularCategories(5)).toEqual([{ id: 'k1' }]);
    expect(mockRpc).toHaveBeenCalledWith('popular_categories', { p_limit: 5 });
  });

  it('temsilci müşterisi adına sipariş verir', async () => {
    mockRpc.mockResolvedValue({ data: 'o1', error: null });
    const id = await placeOrderForCustomer('c1', [{ productId: 'p1', quantity: 2 }], 'Saha');
    expect(id).toBe('o1');
    expect(mockRpc).toHaveBeenCalledWith('place_order_for_customer', {
      p_customer_id: 'c1',
      p_items: [{ product_id: 'p1', quantity: 2 }],
      p_note: 'Saha',
    });
  });

  it('yetkisiz müşteri için veritabanı hatasını iletir', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'Bu müşteri adına sipariş verme yetkiniz yok' } });
    await expect(placeOrderForCustomer('c2', [{ productId: 'p1', quantity: 1 }])).rejects.toThrow('yetkiniz yok');
  });

  it('boş sepette istek atmaz', async () => {
    await expect(placeOrderForCustomer('c1', [])).rejects.toThrow('Sepet boş');
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('temsilcinin müşterilerini listeler', async () => {
    const q = createQueryMock({ data: [{ id: 'c1' }], error: null });
    mockFrom.mockReturnValue(q.builder);
    await listMyCustomers('r1');
    expect(q.calls).toEqual(expect.arrayContaining([['eq', ['sales_rep_id', 'r1']]]));
  });

  it('satış temsilcisi fiyat görebilir', () => {
    expect(isApprovedProfile({ role: 'sales_rep', approval_status: 'pending' })).toBe(true);
    expect(isApprovedProfile({ role: 'customer', approval_status: 'pending' })).toBe(false);
  });
});

describe('setDiscountLimit', () => {
  it('temsilcinin iskonto limitini kaydeder; geçersiz oranda istek atmaz', async () => {
    const q = createQueryMock({ data: null, error: null });
    mockFrom.mockReturnValue(q.builder);
    await setDiscountLimit('r1', 5.555);
    expect(q.calls.find(([m]) => m === 'update')?.[1][0]).toEqual({ max_discount_pct: 5.56 });
    mockFrom.mockClear();
    await expect(setDiscountLimit('r1', 100)).rejects.toThrow('0 ile 99');
    expect(mockFrom).not.toHaveBeenCalled();
  });
});
