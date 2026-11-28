import { customerProfileSchema, fieldErrors, registerSchema } from '@/services/validation';

describe('customerProfileSchema', () => {
  const valid = { full_name: 'Ayşe Yılmaz', phone: '+90 555 111 22 33', address: 'Kadıköy', country: 'Türkiye' };

  it('zorunlu alanlarla geçer, isteğe bağlı alanlar null olur', () => {
    expect(customerProfileSchema.parse(valid)).toEqual({ ...valid, tax_number: null, account_code: null });
  });

  it('zorunlu alanlar için Türkçe hata verir', () => {
    const r = customerProfileSchema.safeParse({ full_name: '', phone: '', address: '', country: '' });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(fieldErrors(r.error)).toMatchObject({
        full_name: 'Ad ve soyad zorunludur',
        address: 'Adres zorunludur',
        country: 'Ülke zorunludur',
      });
    }
  });

  it('vergi numarasını doğrular', () => {
    expect(customerProfileSchema.safeParse({ ...valid, tax_number: '123' }).success).toBe(false);
    expect(customerProfileSchema.safeParse({ ...valid, tax_number: '12345678901' }).success).toBe(true);
  });
});

describe('registerSchema', () => {
  it('e-posta ve şifreyi doğrular', () => {
    const r = registerSchema.safeParse({
      email: 'yanlis',
      password: '123',
      full_name: 'A',
      phone: '+905551112233',
      address: 'x',
      country: 'TR',
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(Object.keys(fieldErrors(r.error))).toEqual(expect.arrayContaining(['email', 'password']));
  });
});
