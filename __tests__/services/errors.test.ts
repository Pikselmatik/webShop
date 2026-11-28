import { toServiceError } from '@/services/errors';

describe('toServiceError', () => {
  it('bilinen auth hatalarını çevirir', () => {
    expect(toServiceError({ message: 'User already registered' }).message).toBe('Bu e-posta adresiyle zaten bir hesap var.');
  });
  it('yetki hatasında genel mesaj verir', () => {
    expect(toServiceError({ code: '42501', message: 'permission denied for table product_prices' }).message).toBe(
      'Bu işlem için yetkiniz yok.',
    );
  });
  it('veritabanının Türkçe mesajını korur', () => {
    expect(toServiceError({ code: '42501', message: 'Sipariş vermek için giriş yapmalısınız' }).message).toBe(
      'Sipariş vermek için giriş yapmalısınız',
    );
  });
  it('hata yoksa varsayılan mesaj', () => {
    expect(toServiceError(null).message).toBe('Beklenmeyen bir hata oluştu.');
  });
});
