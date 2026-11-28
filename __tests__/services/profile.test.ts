import { createQueryMock } from '../helpers/supabaseMock';

const mockFrom = jest.fn();
jest.mock('@/services/supabase', () => ({ supabase: { from: (...a: unknown[]) => mockFrom(...a) } }));

import { getMyProfile, isApprovedProfile, isProfileComplete, updateMyProfile, updateMyStaffProfile } from '@/services/profile';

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
  it('yalnız müşteri alanlarını gönderir (rol / müşteri kodu gönderilmez)', async () => {
    const q = createQueryMock({ data: { id: 'u1' }, error: null });
    mockFrom.mockReturnValue(q.builder);
    await updateMyProfile('u1', {
      full_name: ' Ayşe Yılmaz ',
      phone: '+90 555 111 22 33',
      address: 'Kadıköy',
      country: 'Türkiye',
      tax_number: '',
      tax_office: 'Kadıköy',
      // @ts-expect-error müşteri kodu formdan gönderilemez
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
          tax_office: 'Kadıköy',
        },
      ],
    ]);
  });

  it('personel: yalnız ad soyad zorunlu, telefon boş olabilir', async () => {
    const q = createQueryMock({ data: { id: 'u2' }, error: null });
    mockFrom.mockReturnValue(q.builder);
    await updateMyStaffProfile('u2', { full_name: ' Temsilci ', phone: '' });
    expect(q.calls[0]).toEqual(['update', [{ full_name: 'Temsilci', phone: '' }]]);
    await expect(updateMyStaffProfile('u2', { full_name: '', phone: '' })).rejects.toThrow();
  });

  it('personelde iletişim bilgisi eksik olsa da profil tamam sayılır', () => {
    expect(isProfileComplete({ full_name: 'T', phone: '', address: '', country: '', role: 'sales_rep' })).toBe(true);
    expect(isProfileComplete({ full_name: 'M', phone: '', address: '', country: '', role: 'customer' })).toBe(false);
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
