import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
jest.mock('@/services/supabase', () => ({ supabase: { from: (...a: unknown[]) => mockFrom(...a) } }));

import { getMyProfile, isApprovedProfile, isProfileComplete, updateMyProfile } from '@/services/profile';

beforeEach(() => mockFrom.mockReset());

describe('isProfileComplete', () => {
  const full = { full_name: 'Ayşe', phone: '+90555', address: 'İstanbul', country: 'Türkiye' };
  it('zorunlu alanlar doluysa true', () => expect(isProfileComplete(full)).toBe(true));
  it('herhangi bir zorunlu alan boşsa false', () => {
    expect(isProfileComplete({ ...full, address: '  ' })).toBe(false);
    expect(isProfileComplete(null)).toBe(false);
  });
});

describe('updateMyProfile', () => {
  it('yalnız müşteri alanlarını gönderir (rol/plan gönderilmez)', async () => {
    const q = createQueryMock({ data: { id: 'u1' }, error: null });
    mockFrom.mockReturnValue(q.builder);
    await updateMyProfile('u1', {
      full_name: ' Ayşe Yılmaz ',
      phone: '+90 555 111 22 33',
      address: 'Kadıköy',
      country: 'Türkiye',
      tax_number: '',
      account_code: 'C-1',
    });
    expect(q.calls[0]).toEqual([
      'update',
      [
        {
          full_name: 'Ayşe Yılmaz',
          phone: '+90 555 111 22 33',
          address: 'Kadıköy',
          country: 'Türkiye',
          tax_number: null,
          account_code: 'C-1',
        },
      ],
    ]);
  });

  it('geçersiz girdide istek atmaz', async () => {
    await expect(
      updateMyProfile('u1', { full_name: '', phone: '', address: '', country: '' }),
    ).rejects.toThrow();
    expect(mockFrom).not.toHaveBeenCalled();
  });
});

describe('getMyProfile', () => {
  it('profili getirir', async () => {
    mockFrom.mockReturnValue(createQueryMock({ data: { id: 'u1' }, error: null }).builder);
    await expect(getMyProfile('u1')).resolves.toEqual({ id: 'u1' });
  });
});

describe('isApprovedProfile', () => {
  it('yalnız onaylı müşteri ve yönetici fiyat görebilir', () => {
    expect(isApprovedProfile({ role: 'customer', approval_status: 'pending' })).toBe(false);
    expect(isApprovedProfile({ role: 'customer', approval_status: 'rejected' })).toBe(false);
    expect(isApprovedProfile({ role: 'customer', approval_status: 'approved' })).toBe(true);
    expect(isApprovedProfile({ role: 'admin', approval_status: 'pending' })).toBe(true);
    expect(isApprovedProfile(null)).toBe(false);
  });
});
