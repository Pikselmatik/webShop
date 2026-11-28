import { z } from 'zod';

// structure.md > Müşteri: zorunlu ve isteğe bağlı alanlar
const requiredText = (label: string) =>
  z.string().trim().min(1, `${label} zorunludur`);
const optionalText = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null));

export const customerProfileSchema = z.object({
  full_name: requiredText('Ad ve soyad').max(120),
  phone: requiredText('Telefon numarası').regex(/^\+?[0-9 ()-]{7,20}$/, 'Geçerli bir telefon numarası girin'),
  address: requiredText('Adres').max(500),
  country: requiredText('Ülke').max(80),
  tax_number: optionalText.refine((v) => v === null || /^[0-9]{10,11}$/.test(v), {
    message: 'Vergi numarası 10 veya 11 haneli olmalıdır',
  }),
  tax_office: optionalText.refine((v) => v === null || v.length <= 80, { message: 'Vergi dairesi en fazla 80 karakter' }),
});

/** Personel (müşteri dışı roller): yalnız ad soyad zorunlu, telefon isteğe bağlı. */
export const staffProfileSchema = z.object({
  full_name: requiredText('Ad ve soyad').max(120),
  phone: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\+?[0-9 ()-]{7,20}$/.test(v), 'Geçerli bir telefon numarası girin'),
});
export type StaffProfileInput = z.input<typeof staffProfileSchema>;

export type CustomerProfileInput = z.input<typeof customerProfileSchema>;
export type CustomerProfile = z.output<typeof customerProfileSchema>;

export const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email('Geçerli bir e-posta adresi girin'),
  password: z.string().min(8, 'Şifre en az 8 karakter olmalıdır'),
});

export const registerSchema = credentialsSchema.and(customerProfileSchema);
export type RegisterInput = z.input<typeof registerSchema>;

export const cartItemSchema = z.object({
  productId: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  unit: z.string(),
  quantity: z.number().int().positive().max(10000),
});
export const cartSchema = z.array(cartItemSchema);
export type CartItem = z.infer<typeof cartItemSchema>;

/** Form hatalarını alan adına göre düz bir nesneye çevirir. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
