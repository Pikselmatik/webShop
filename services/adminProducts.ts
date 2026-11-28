import { z } from 'zod';

import type { TablesInsert } from '@/types/database.types';

import type { ProductWithCategory } from './catalog';
import { toServiceError } from './errors';
import { supabase } from './supabase';

export const PRODUCT_IMAGE_BUCKET = 'product-images';
export const UNIT_OPTIONS = ['adet', 'paket', 'kutu', 'set', 'rulo', 'koli', 'bidon', 'çift', 'çuval', 'kg', 'litre', 'metre'];

const TR_MAP: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

/** "27\" IPS Monitör" + "ELK-004" → "27-ips-monitor-elk-004" (seed ile aynı biçim). */
export function slugify(...parts: string[]): string {
  return parts
    .join(' ')
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşüâîû]/g, (ch) => TR_MAP[ch] ?? ch)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

// Boş alan 0'a dönüşmesin: '' → undefined → "zorunlu" hatası.
const blankToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);

const money = z.preprocess(blankToUndefined, z.coerce.number({ message: 'Fiyat zorunludur' }))
  .refine((n) => Number.isFinite(n) && n >= 0, 'Fiyat 0 veya daha büyük olmalı')
  .transform((n) => Math.round(n * 100) / 100);

export const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Ürün adı en az 2 karakter olmalı').max(160),
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{1,31}$/, 'Stok kodu harf, rakam ve tire içermeli (ör. KRT-011)'),
  category_id: z.string().uuid('Kategori seçin'),
  unit: z.string().trim().min(1, 'Birim seçin').max(20),
  description: z.string().trim().max(4000).default(''),
  price: money,
  stock: z.preprocess(
    blankToUndefined,
    z.coerce
      .number({ message: 'Stok zorunludur' })
      .int('Stok tam sayı olmalı')
      .min(0, 'Stok 0 veya daha büyük olmalı')
      .max(10_000_000),
  ),
  is_active: z.boolean(),
  image_url: z
    .string()
    .trim()
    .transform((v) => (v ? v : null))
    .nullable()
    .refine((v) => v === null || /^https?:\/\/\S+$/.test(v), 'Görsel adresi http(s):// ile başlamalı'),
});

export type ProductFormInput = z.input<typeof productFormSchema>;
export type ProductFormValues = z.output<typeof productFormSchema>;

export type EditableProduct = ProductWithCategory & { price: number | null };

/** Yönetici: ürünü (gizli olsa da) fiyatıyla birlikte getirir. */
export async function getProductForEdit(id: string): Promise<EditableProduct | null> {
  const { data, error } = await supabase
    .from('products')
    .select('*, category:categories(id, name, slug), price:product_prices(price)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw toServiceError(error);
  if (!data) return null;
  const { price, ...rest } = data as typeof data & { price: { price: number } | { price: number }[] | null };
  const p = Array.isArray(price) ? price[0] : price;
  return { ...rest, price: p ? Number(p.price) : null };
}

function friendly(error: { code?: string; message?: string }) {
  if (error.code === '23505') {
    return toServiceError({ message: 'Bu stok kodu veya ürün adresi başka bir üründe kullanılıyor', code: error.code });
  }
  return toServiceError(error);
}

/** Yönetici: yeni ürün oluşturur veya mevcut ürünü günceller; fiyatı da kaydeder. Ürün kimliğini döndürür. */
export async function saveProduct(id: string | null, values: ProductFormValues): Promise<string> {
  const row: TablesInsert<'products'> = {
    name: values.name,
    sku: values.sku,
    slug: slugify(values.name, values.sku),
    category_id: values.category_id,
    unit: values.unit,
    description: values.description,
    stock: values.stock,
    is_active: values.is_active,
    image_url: values.image_url,
  };
  let productId = id;
  if (productId) {
    const { error } = await supabase.from('products').update(row).eq('id', productId);
    if (error) throw friendly(error);
  } else {
    const { data, error } = await supabase.from('products').insert(row).select('id').single();
    if (error) throw friendly(error);
    productId = data.id;
  }
  const { error: priceError } = await supabase
    .from('product_prices')
    .upsert({ product_id: productId, price: values.price });
  if (priceError) throw toServiceError(priceError);
  return productId;
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Yönetici: seçilen görseli Storage'a yükler ve herkese açık adresini döndürür. */
export async function uploadProductImage(
  uri: string,
  mimeType: string | null | undefined,
  folder: 'products' | 'categories' = 'products',
): Promise<string> {
  const type = mimeType && EXT[mimeType] ? mimeType : 'image/jpeg';
  const res = await fetch(uri);
  const body = await res.arrayBuffer();
  if (body.byteLength > MAX_IMAGE_BYTES) throw toServiceError({ message: 'Görsel en fazla 5 MB olabilir' });
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${EXT[type]}`;
  const { error } = await supabase.storage.from(PRODUCT_IMAGE_BUCKET).upload(path, body, { contentType: type, upsert: false });
  if (error) throw toServiceError({ message: error.message || 'Görsel yüklenemedi' });
  return supabase.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}

// ---------------------------------------------------------------------------
// Kategoriler (Yönetim > Kategoriler)
// ---------------------------------------------------------------------------

export const categoryFormSchema = z.object({
  name: z.string().trim().min(2, 'Kategori adı en az 2 karakter').max(80, 'Kategori adı en fazla 80 karakter'),
  description: z.string().trim().max(500, 'Açıklama en fazla 500 karakter').default(''),
  image_url: z
    .string()
    .trim()
    .url('Geçerli bir görsel adresi girin')
    .nullish()
    .or(z.literal(''))
    .transform((v) => v || null),
});
export type CategoryFormInput = z.input<typeof categoryFormSchema>;

/** Yeni kategori; adres (slug) addan üretilir, sona eklenir. */
export async function createCategory(input: CategoryFormInput): Promise<string> {
  const values = categoryFormSchema.parse(input);
  const slug = slugify(values.name);
  if (!slug) throw toServiceError({ message: 'Kategori adı harf veya rakam içermeli' });
  const { data: last } = await supabase
    .from('categories')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from('categories')
    .insert({ ...values, slug, sort_order: (last?.sort_order ?? 0) + 1 })
    .select('id')
    .single();
  if (error) {
    if (error.code === '23505') throw toServiceError({ message: 'Bu adla bir kategori zaten var' });
    throw toServiceError(error);
  }
  return data.id;
}

export async function updateCategory(id: string, input: CategoryFormInput): Promise<void> {
  const values = categoryFormSchema.parse(input);
  const { error } = await supabase.from('categories').update(values).eq('id', id);
  if (error) throw toServiceError(error);
}

/** Ürünü olan kategori silinmez (sipariş geçmişi ürünlere bağlı); önce ürünler taşınmalı. */
export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) {
    if (error.code === '23503') {
      throw toServiceError({ message: 'Bu kategoride ürün var; silmeden önce ürünleri başka kategoriye taşıyın' });
    }
    throw toServiceError(error);
  }
}
