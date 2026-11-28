import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
const mockRpc = jest.fn();
const mockInvoke = jest.fn();
jest.mock('@/services/supabase', () => ({
  supabase: {
    from: (...a: unknown[]) => mockFrom(...a),
    rpc: (...a: unknown[]) => mockRpc(...a),
    functions: { invoke: (...a: unknown[]) => mockInvoke(...a) },
  },
}));

import {
  createPermission,
  createRole,
  createStaffAccount,
  deleteRole,
  getNotifications,
  listRolePermissions,
  roleKeyFromName,
  setRolePermission,
} from '@/services/roles';

beforeEach(() => {
  mockFrom.mockReset();
  mockRpc.mockReset();
  mockInvoke.mockReset();
});

describe('roller', () => {
  it('rol adından anahtar üretir', () => {
    expect(roleKeyFromName('Depo Sorumlusu')).toBe('depo-sorumlusu');
    expect(roleKeyFromName('1. Bölge Şefi')).toBe('rol-1-bolge-sefi');
  });

  it('rol oluşturur; aynı ad için anlaşılır hata verir', async () => {
    const ok = createQueryMock({ data: { key: 'depo-sorumlusu' }, error: null });
    mockFrom.mockReturnValue(ok.builder);
    await createRole({ name: 'Depo Sorumlusu' });
    expect(ok.calls[0]).toEqual(['insert', [{ key: 'depo-sorumlusu', name: 'Depo Sorumlusu', description: '' }]]);
    const dup = createQueryMock({ data: null, error: { code: '23505', message: 'dup' } });
    mockFrom.mockReturnValue(dup.builder);
    await expect(createRole({ name: 'Depo Sorumlusu' })).rejects.toThrow('zaten var');
  });

  it('kullanıcısı olan rol silinmez', async () => {
    const q = createQueryMock({ data: null, error: { code: '23503', message: 'fk' } });
    mockFrom.mockReturnValue(q.builder);
    await expect(deleteRole('depo')).rejects.toThrow('önce kullanıcıların rolünü değiştirin');
  });

  it('izin verir / geri alır; yönetici rolüne dokunmaz', async () => {
    const q = createQueryMock({ data: null, error: null });
    mockFrom.mockReturnValue(q.builder);
    await setRolePermission('depo', 'catalog.manage', true);
    await setRolePermission('depo', 'catalog.manage', false);
    expect(q.calls.map(([m]) => m)).toEqual(['upsert', 'delete', 'eq', 'eq']);
    await expect(setRolePermission('admin', 'catalog.manage', false)).rejects.toThrow('değiştirilemez');
  });

  it('rol-izin eşlemesini kümeye çevirir', async () => {
    const q = createQueryMock({ data: [{ role_key: 'r', permission_key: 'a' }, { role_key: 'r', permission_key: 'b' }], error: null });
    mockFrom.mockReturnValue(q.builder);
    const m = await listRolePermissions();
    expect([...(m.r ?? [])]).toEqual(['a', 'b']);
  });

  it('izin anahtarını doğrular', async () => {
    await expect(createPermission({ name: 'Stok sayımı', key: 'Stok Sayım' })).rejects.toThrow();
    const q = createQueryMock({ data: { key: 'stok.sayim' }, error: null });
    mockFrom.mockReturnValue(q.builder);
    await createPermission({ name: 'Stok sayımı', key: 'stok.sayim' });
    expect(q.calls[0]?.[1][0]).toMatchObject({ key: 'stok.sayim', category: 'Özel' });
  });
});

describe('bildirimler ve personel', () => {
  it('bildirim sayılarını sayıya çevirir', async () => {
    mockRpc.mockResolvedValue({ data: { pending_members: '2', pending_status_requests: 0, pending_orders: 3 }, error: null });
    await expect(getNotifications()).resolves.toEqual({ pending_members: 2, pending_status_requests: 0, pending_orders: 3 });
  });

  it('müşteri rolünde personel açılmaz; fonksiyon hatası iletilir', async () => {
    const base = { full_name: 'Ali Veli', email: 'ali@ornek.com', password: 'Gecici123', role: 'customer' };
    await expect(createStaffAccount(base)).rejects.toThrow('kendileri kayıt olur');
    mockInvoke.mockResolvedValue({ data: null, error: { context: { json: () => Promise.resolve({ error: 'Bu e-posta adresiyle zaten bir hesap var' }) } } });
    await expect(createStaffAccount({ ...base, role: 'sales_rep' })).rejects.toThrow('zaten bir hesap var');
    mockInvoke.mockResolvedValue({ data: { id: 'u9' }, error: null });
    await expect(createStaffAccount({ ...base, role: 'sales_rep' })).resolves.toBe('u9');
    expect(mockInvoke).toHaveBeenLastCalledWith('admin-create-user', { body: expect.objectContaining({ role: 'sales_rep', email: 'ali@ornek.com' }) });
  });
});
