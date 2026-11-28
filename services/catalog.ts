import type { Tables } from '@/types/database.types';

import { toServiceError } from './errors';
import { supabase } from './supabase';

export type Category = Tables<'categories'>;
export type Product = Tables<'products'>;
export type ProductWithCategory = Product & { category: Pick<Category, 'id' | 'name' | 'slug'> | null };
export type PriceMap = Record<string, { price: number; currency: string }>;

export const DEFAULT_PAGE_SIZE = 20;

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number; hasMore: boolean };

export function pageRange(page: number, pageSize: number): [number, number] {
  const safePage = Math.max(0, Math.floor(page));
  const from = safePage * pageSize;
  return [from, from + pageSize - 1];
}

export async function listCategories(): Promise<Category[]> {
  // Kategori sayısı küçük ve sabit; yine de üst sınır uygulanır.
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true })
    .range(0, 99);
  if (error) throw toServiceError(error);
  return data;
}

/**
 * Popüler kategoriler: yöneticinin işaretledikleri önce, kalanı son 90 günün satışına göre
 * (veritabanında popular_categories). Satış rakamları istemciye gelmez.
 */
export async function listPopularCategories(limit = 5): Promise<Category[]> {
  const { data, error } = await supabase.rpc('popular_categories', { p_limit: limit });
  if (error) throw toServiceError(error);
  return data ?? [];
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const { data, error } = await supabase.from('categories').select('*').eq('slug', slug).maybeSingle();
  if (error) throw toServiceError(error);
  return data;
}

export type ProductQuery = {
  categoryId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

/** PostgREST `or`/`ilike` filtresi için arama metnindeki özel karakterleri temizler. */
export function sanitizeSearch(search: string): string {
  return search.replace(/[%_,()*\\]/g, ' ').trim();
}

export async function listProducts({
  categoryId,
  search,
  page = 0,
  pageSize = DEFAULT_PAGE_SIZE,
}: ProductQuery = {}): Promise<Page<ProductWithCategory>> {
  const [from, to] = pageRange(page, pageSize);
  let query = supabase
    .from('products')
    .select('*, category:categories(id, name, slug)', { count: 'exact' })
    .order('name', { ascending: true })
    .range(from, to);
  if (categoryId) query = query.eq('category_id', categoryId);
  const term = search ? sanitizeSearch(search) : '';
  if (term) query = query.or(`name.ilike.%${term}%,sku.ilike.%${term}%`);

  const { data, error, count } = await query;
  if (error) throw toServiceError(error);
  const total = count ?? data.length;
  return { items: data, total, page, pageSize, hasMore: from + data.length < total };
}

export async function getProductBySlug(slug: string): Promise<ProductWithCategory | null> {
  const { data, error } = await supabase
    .from('products')
    .select('*, category:categories(id, name, slug)')
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw toServiceError(error);
  return data;
}

/**
 * Ürün fiyatlarını getirir. Fiyat tablosu yalnızca yönetici onaylı müşterilere açıktır
 * (RLS); diğer kullanıcılar için istek atılmadan boş sonuç döner.
 */
export async function getPrices(productIds: string[], canSeePrices: boolean): Promise<PriceMap> {
  if (!canSeePrices || productIds.length === 0) return {};
  const ids = [...new Set(productIds)].slice(0, 200);
  const { data, error } = await supabase
    .from('product_prices')
    .select('product_id, price, currency')
    .in('product_id', ids)
    .range(0, ids.length - 1);
  if (error) throw toServiceError(error);
  return Object.fromEntries(data.map((p) => [p.product_id, { price: Number(p.price), currency: p.currency }]));
}
