/** Supabase / Postgres hatalarını kullanıcıya gösterilecek Türkçe mesaja çevirir. */
type ErrorLike = { message?: string; code?: string } | null | undefined;

const authMessages: Record<string, string> = {
  'Invalid login credentials': 'E-posta veya şifre hatalı.',
  'User already registered': 'Bu e-posta adresiyle zaten bir hesap var.',
  'Email not confirmed': 'E-posta adresinizi doğrulamanız gerekiyor. Gelen kutunuzu kontrol edin.',
};

export class ServiceError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
  }
}

export function toServiceError(error: ErrorLike, fallback = 'Beklenmeyen bir hata oluştu.'): ServiceError {
  if (!error) return new ServiceError(fallback);
  const message = error.message ?? '';
  if (authMessages[message]) return new ServiceError(authMessages[message], error.code);
  if (error.code === '42501') {
    // Veritabanındaki RLS / yetki hataları; place_order kendi Türkçe mesajını üretir.
    return new ServiceError(message && /[ığüşöçİ]/.test(message) ? message : 'Bu işlem için yetkiniz yok.', error.code);
  }
  if (error.code === '22023' && message) return new ServiceError(message, error.code);
  return new ServiceError(message || fallback, error.code);
}
