const mockAuth = {
  signInWithPassword: jest.fn(),
  signUp: jest.fn(),
  signOut: jest.fn(),
  getSession: jest.fn(),
  onAuthStateChange: jest.fn(),
};
jest.mock('@/services/supabase', () => ({ supabase: { get auth() { return mockAuth; } } }));

import { signIn, signUp } from '@/services/auth';

beforeEach(() => Object.values(mockAuth).forEach((f) => f.mockReset()));

describe('signIn', () => {
  it('e-postayı normalize eder', async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ data: { session: { id: 's' } }, error: null });
    await signIn(' Ayse@Example.com ', 'sifre1234');
    expect(mockAuth.signInWithPassword).toHaveBeenCalledWith({ email: 'ayse@example.com', password: 'sifre1234' });
  });

  it('hatalı girişte Türkçe mesaj verir', async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ data: {}, error: { message: 'Invalid login credentials' } });
    await expect(signIn('a@b.co', 'sifre1234')).rejects.toThrow('E-posta veya şifre hatalı.');
  });
});

describe('signUp', () => {
  it('müşteri bilgilerini user metadata olarak gönderir', async () => {
    mockAuth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    await signUp({
      email: 'a@b.co',
      password: 'sifre1234',
      full_name: 'Ayşe',
      phone: '+905551112233',
      address: 'İstanbul',
      country: 'Türkiye',
      tax_number: '1234567890',
    });
    expect(mockAuth.signUp).toHaveBeenCalledWith({
      email: 'a@b.co',
      password: 'sifre1234',
      options: {
        data: {
          full_name: 'Ayşe',
          phone: '+905551112233',
          address: 'İstanbul',
          country: 'Türkiye',
          tax_number: '1234567890',
          account_code: null,
        },
      },
    });
  });

  it('zorunlu alan eksikse istek atmaz', async () => {
    await expect(
      signUp({ email: 'a@b.co', password: 'sifre1234', full_name: '', phone: '', address: '', country: '' }),
    ).rejects.toThrow();
    expect(mockAuth.signUp).not.toHaveBeenCalled();
  });
});
