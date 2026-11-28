import { z } from 'zod';

import type { TablesInsert, TablesUpdate } from '@/types/database.types';

import { slugify } from './adminProducts';
import { toServiceError } from './errors';
import { supabase } from './supabase';

/**
 * Excel ile içe / dışa aktarım (ürünler, kategoriler, müşteri bilgileri). Bu dosya Excel kütüphanesine
 * bağlı değildir: satırlar düz dizi (ilk satır başlık) olarak gelir / gider; dosya okuma-yazma
 * `components/admin/DataTransfer.web.tsx` içindedir.
 *
 * Kurallar: ürünler stok koduyla, kategoriler adresle (slug), müşteriler müşteri koduyla eşleşir.
 * Eşleşen kayıt güncellenir, yeni ürün / kategori eklenir. Müşteri hesabı Excel'le açılmaz (giriş
 * hesabı gerekir); yalnız mevcut müşterilerin bilgileri güncellenir. Excel'le hiçbir kayıt silinmez.
 */

export type Dataset = 'products' | 'categories' | 'customers';
export type Cell = string | number | boolean | Date | null | undefined;
export type SheetRows = Cell[][];

export const DATASETS: Record<Dataset, { label: string; fileName: string; headers: string[] }> = {
  products: {
    label: 'Ürünler',
    fileName: 'urunler.xlsx',
    headers: ['Stok kodu', 'Ad', 'Kategori', 'Birim', 'Açıklama', 'Fiyat', 'Stok', 'Yayında'],
  },
  categories: { label: 'Kategoriler', fileName: 'kategoriler.xlsx', headers: ['Adres', 'Ad', 'Açıklama', 'Sıra'] },
  customers: {
    label: 'Müşteri bilgileri',
    fileName: 'musteriler.xlsx',
    // Son iki sütun yalnız bilgi amaçlıdır; içe aktarımda dikkate alınmaz.
    headers: ['Müşteri kodu', 'Ad soyad', 'Telefon', 'Adres', 'Ülke', 'Vergi numarası', 'Vergi dairesi', 'Onay durumu', 'Satış temsilcisi'],
  },
};

const MAX_ROWS = 5000;
const PAGE = 1000;

export type RowError = { row: number; message: string };
export type Parsed<T> = { rows: T[]; errors: RowError[] };
export type ImportResult = { created: number; updated: number; errors: RowError[] };

// ---------------------------------------------------------------------------
// Hücre yardımcıları
// ---------------------------------------------------------------------------

export function cellText(v: Cell): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v).trim();
}

const norm = (s: string) => s.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();

/** "12,50" / "1.234,50" / 12.5 → 12.5; boşsa undefined. */
export function cellNumber(v: Cell): number | undefined {
  if (typeof v === 'number') return v;
  const t = cellText(v);
  if (!t) return undefined;
  const cleaned = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  const n = Number(cleaned.replace(/\s/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

/** Evet/Hayır, true/false, 1/0; boşsa undefined. */
export function cellBool(v: Cell): boolean | undefined {
  if (typeof v === 'boolean') return v;
  const t = norm(cellText(v));
  if (!t) return undefined;
  if (['evet', 'e', 'true', '1', 'yes', 'aktif', 'yayında'].includes(t)) return true;
  if (['hayır', 'hayir', 'h', 'false', '0', 'no', 'pasif'].includes(t)) return false;
  return undefined;
}

/** Başlık satırına göre her satırı { başlık: hücre } nesnesine çevirir; boş satırlar atlanır. */
export function rowsToRecords(sheet: SheetRows, headers: string[]): { line: number; get: (h: string) => Cell }[] {
  const [head, ...body] = sheet;
  if (!head) throw toServiceError({ message: 'Dosya boş' });
  const index = new Map(head.map((h, i) => [norm(cellText(h)), i]));
  const missing = headers.slice(0, 2).filter((h) => !index.has(norm(h)));
  if (missing.length) throw toServiceError({ message: `Başlık satırında eksik sütun: ${missing.join(', ')}` });
  if (body.length > MAX_ROWS) throw toServiceError({ message: `En fazla ${MAX_ROWS} satır yüklenebilir` });
  return body
    .map((cells, i) => ({
      line: i + 2,
      get: (h: string) => {
        const idx = index.get(norm(h));
        return idx === undefined ? undefined : cells[idx];
      },
      empty: cells.every((c) => cellText(c) === ''),
    }))
    .filter((r) => !r.empty)
    .map(({ line, get }) => ({ line, get }));
}

const issue = (e: z.ZodError) => e.issues[0]?.message ?? 'Geçersiz satır';

// ---------------------------------------------------------------------------
// Kategoriler
// ---------------------------------------------------------------------------

const categoryRow = z.object({
  slug: z.string().min(1, 'Adres üretilemedi (adı harf veya rakam içermeli)'),
  name: z.string().min(2, 'Ad en az 2 karakter').max(80, 'Ad en fazla 80 karakter'),
  description: z.string().max(500, 'Açıklama en fazla 500 karakter').optional(),
  sort_order: z.number().int('Sıra tam sayı olmalı').optional(),
});
export type CategoryRow = z.infer<typeof categoryRow>;

export function parseCategories(sheet: SheetRows): Parsed<CategoryRow> {
  const out: Parsed<CategoryRow> = { rows: [], errors: [] };
  const seen = new Set<string>();
  for (const r of rowsToRecords(sheet, DATASETS.categories.headers)) {
    const name = cellText(r.get('Ad'));
    const description = cellText(r.get('Açıklama'));
    const parsed = categoryRow.safeParse({
      slug: slugify(cellText(r.get('Adres')) || name),
      name,
      description: description || undefined,
      sort_order: cellNumber(r.get('Sıra')),
    });
    if (!parsed.success) out.errors.push({ row: r.line, message: issue(parsed.error) });
    else if (seen.has(parsed.data.slug)) out.errors.push({ row: r.line, message: `"${parsed.data.slug}" adresi dosyada birden fazla` });
    else {
      seen.add(parsed.data.slug);
      out.rows.push(parsed.data);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Ürünler
// ---------------------------------------------------------------------------

const productRow = z.object({
  sku: z.string().min(1, 'Stok kodu zorunlu').max(60, 'Stok kodu en fazla 60 karakter'),
  name: z.string().min(2, 'Ad en az 2 karakter').max(200, 'Ad en fazla 200 karakter'),
  category: z.string().min(1, 'Kategori zorunlu'),
  unit: z.string().max(20, 'Birim en fazla 20 karakter').optional(),
  description: z.string().max(5000, 'Açıklama çok uzun').optional(),
  price: z.number({ message: 'Fiyat sayı olmalı' }).min(0, 'Fiyat 0 veya büyük olmalı').optional(),
  stock: z.number({ message: 'Stok sayı olmalı' }).int('Stok tam sayı olmalı').min(0, 'Stok 0 veya büyük olmalı').optional(),
  is_active: z.boolean().optional(),
});
export type ProductRow = z.infer<typeof productRow>;

export function parseProducts(sheet: SheetRows): Parsed<ProductRow> {
  const out: Parsed<ProductRow> = { rows: [], errors: [] };
  const seen = new Set<string>();
  for (const r of rowsToRecords(sheet, DATASETS.products.headers)) {
    const opt = (h: string) => cellText(r.get(h)) || undefined;
    const activeRaw = cellText(r.get('Yayında'));
    const is_active = cellBool(r.get('Yayında'));
    if (activeRaw && is_active === undefined) {
      out.errors.push({ row: r.line, message: '"Yayında" Evet veya Hayır olmalı' });
      continue;
    }
    const parsed = productRow.safeParse({
      sku: cellText(r.get('Stok kodu')),
      name: cellText(r.get('Ad')),
      category: cellText(r.get('Kategori')),
      unit: opt('Birim'),
      description: opt('Açıklama'),
      price: cellNumber(r.get('Fiyat')),
      stock: cellNumber(r.get('Stok')),
      is_active,
    });
    if (!parsed.success) out.errors.push({ row: r.line, message: issue(parsed.error) });
    else if (seen.has(parsed.data.sku)) out.errors.push({ row: r.line, message: `"${parsed.data.sku}" stok kodu dosyada birden fazla` });
    else {
      seen.add(parsed.data.sku);
      out.rows.push({ ...parsed.data, price: parsed.data.price === undefined ? undefined : Math.round(parsed.data.price * 100) / 100 });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Müşteri bilgileri
// ---------------------------------------------------------------------------

const customerRow = z.object({
  account_code: z.string().min(1, 'Müşteri kodu zorunlu'),
  full_name: z.string().min(1, 'Ad soyad zorunlu').max(120).optional(),
  phone: z.string().regex(/^\+?[0-9 ()-]{7,20}$/, 'Geçerli bir telefon numarası girin').optional(),
  address: z.string().max(500).optional(),
  country: z.string().max(80).optional(),
  tax_number: z.string().regex(/^[0-9]{10,11}$/, 'Vergi numarası 10 veya 11 haneli olmalıdır').optional(),
  tax_office: z.string().max(80).optional(),
});
export type CustomerRow = z.infer<typeof customerRow>;

export function parseCustomers(sheet: SheetRows): Parsed<CustomerRow> {
  const out: Parsed<CustomerRow> = { rows: [], errors: [] };
  const seen = new Set<string>();
  for (const r of rowsToRecords(sheet, DATASETS.customers.headers)) {
    // Boş hücre "değiştirme" demektir; mevcut bilgi silinmez.
    const opt = (h: string) => cellText(r.get(h)) || undefined;
    const parsed = customerRow.safeParse({
      account_code: cellText(r.get('Müşteri kodu')),
      full_name: opt('Ad soyad'),
      phone: opt('Telefon'),
      address: opt('Adres'),
      country: opt('Ülke'),
      tax_number: opt('Vergi numarası'),
      tax_office: opt('Vergi dairesi'),
    });
    if (!parsed.success) out.errors.push({ row: r.line, message: issue(parsed.error) });
    else if (seen.has(parsed.data.account_code)) out.errors.push({ row: r.line, message: `"${parsed.data.account_code}" dosyada birden fazla` });
    else {
      seen.add(parsed.data.account_code);
      out.rows.push(parsed.data);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Dışa aktarım
// ---------------------------------------------------------------------------

async function fetchAll<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const out: T[] = [];
  for (let from = 0; from < MAX_ROWS; from += PAGE) {
    const { data, error } = await fetchPage(from, from + PAGE - 1);
    if (error) throw toServiceError(error as { message?: string; code?: string });
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

const approvalLabels: Record<string, string> = { pending: 'Onay bekliyor', approved: 'Onaylandı', rejected: 'Reddedildi' };

/** Seçilen veriyi başlık satırıyla birlikte tablo olarak döndürür. */
export async function exportRows(dataset: Dataset): Promise<SheetRows> {
  const head = DATASETS[dataset].headers;
  if (dataset === 'categories') {
    const rows = await fetchAll((f, t) =>
      supabase.from('categories').select('slug, name, description, sort_order').order('sort_order').range(f, t),
    );
    return [head, ...rows.map((c) => [c.slug, c.name, c.description, c.sort_order])];
  }
  if (dataset === 'products') {
    const rows = await fetchAll((f, t) =>
      supabase
        .from('products')
        .select('sku, name, unit, description, stock, is_active, category:categories(name), price:product_prices(price)')
        .order('sku')
        .range(f, t),
    );
    return [
      head,
      ...rows.map((p) => [
        p.sku,
        p.name,
        p.category?.name ?? '',
        p.unit,
        p.description,
        p.price?.price ?? null,
        p.stock,
        p.is_active ? 'Evet' : 'Hayır',
      ]),
    ];
  }
  const rows = await fetchAll((f, t) =>
    supabase
      .from('profiles')
      .select('id, account_code, full_name, phone, address, country, tax_number, tax_office, approval_status, sales_rep_id')
      .eq('role', 'customer')
      .order('account_code')
      .range(f, t),
  );
  const { data: reps } = await supabase.from('profiles').select('id, full_name').neq('role', 'customer').range(0, 999);
  const repName = new Map((reps ?? []).map((r) => [r.id, r.full_name]));
  return [
    head,
    ...rows.map((c) => [
      c.account_code,
      c.full_name,
      c.phone,
      c.address,
      c.country,
      c.tax_number,
      c.tax_office,
      approvalLabels[c.approval_status] ?? c.approval_status,
      c.sales_rep_id ? (repName.get(c.sales_rep_id) ?? '') : '',
    ]),
  ];
}

// ---------------------------------------------------------------------------
// İçe aktarım
// ---------------------------------------------------------------------------

/** Satır satır güncellemeleri sınırlı eşzamanlılıkla çalıştırır. */
async function eachLimited<T>(items: T[], fn: (item: T) => Promise<void>, limit = 8) {
  for (let i = 0; i < items.length; i += limit) await Promise.all(items.slice(i, i + limit).map(fn));
}

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export async function importCategories(rows: CategoryRow[]): Promise<ImportResult> {
  const result: ImportResult = { created: 0, updated: 0, errors: [] };
  const existing = await fetchAll((f, t) => supabase.from('categories').select('id, slug, sort_order').range(f, t));
  const bySlug = new Map(existing.map((c) => [c.slug, c.id]));
  let nextOrder = Math.max(0, ...existing.map((c) => c.sort_order)) + 1;

  const inserts: TablesInsert<'categories'>[] = [];
  const updates: { id: string; values: TablesUpdate<'categories'> }[] = [];
  for (const r of rows) {
    const values = { name: r.name, ...(r.description !== undefined && { description: r.description }), ...(r.sort_order !== undefined && { sort_order: r.sort_order }) };
    const id = bySlug.get(r.slug);
    if (id) updates.push({ id, values });
    else inserts.push({ slug: r.slug, ...values, sort_order: r.sort_order ?? nextOrder++ });
  }
  for (const part of chunk(inserts, 200)) {
    const { error } = await supabase.from('categories').insert(part);
    if (error) throw toServiceError(error);
    result.created += part.length;
  }
  await eachLimited(updates, async (u) => {
    const { error } = await supabase.from('categories').update(u.values).eq('id', u.id);
    if (error) result.errors.push({ row: 0, message: error.message });
    else result.updated += 1;
  });
  return result;
}

export async function importProducts(rows: ProductRow[]): Promise<ImportResult> {
  const result: ImportResult = { created: 0, updated: 0, errors: [] };
  const cats = await fetchAll((f, t) => supabase.from('categories').select('id, slug, name').range(f, t));
  const catId = new Map<string, string>();
  for (const c of cats) {
    catId.set(norm(c.name), c.id);
    catId.set(norm(c.slug), c.id);
  }
  const existing = await fetchAll((f, t) => supabase.from('products').select('id, sku').range(f, t));
  const bySku = new Map(existing.map((p) => [p.sku, p.id]));

  const inserts: (TablesInsert<'products'> & { price?: number })[] = [];
  const updates: { id: string; values: TablesUpdate<'products'>; price?: number }[] = [];
  rows.forEach((r) => {
    const category_id = catId.get(norm(r.category));
    if (!category_id) {
      result.errors.push({ row: 0, message: `${r.sku}: "${r.category}" kategorisi bulunamadı` });
      return;
    }
    const values = {
      name: r.name,
      slug: slugify(r.name, r.sku),
      category_id,
      ...(r.unit !== undefined && { unit: r.unit }),
      ...(r.description !== undefined && { description: r.description }),
      ...(r.stock !== undefined && { stock: r.stock }),
      ...(r.is_active !== undefined && { is_active: r.is_active }),
    };
    const id = bySku.get(r.sku);
    if (id) updates.push({ id, values, price: r.price });
    else inserts.push({ sku: r.sku, ...values, price: r.price });
  });

  const prices: { product_id: string; price: number }[] = [];
  for (const part of chunk(inserts, 200)) {
    const { data, error } = await supabase
      .from('products')
      .insert(part.map(({ price: _price, ...p }) => p))
      .select('id, sku');
    if (error) throw toServiceError(error);
    result.created += part.length;
    const priceBySku = new Map(part.map((p) => [p.sku, p.price]));
    for (const p of data) {
      const price = priceBySku.get(p.sku);
      if (price !== undefined) prices.push({ product_id: p.id, price });
    }
  }
  await eachLimited(updates, async (u) => {
    const { error } = await supabase.from('products').update(u.values).eq('id', u.id);
    if (error) result.errors.push({ row: 0, message: error.message });
    else {
      result.updated += 1;
      if (u.price !== undefined) prices.push({ product_id: u.id, price: u.price });
    }
  });
  for (const part of chunk(prices, 500)) {
    const { error } = await supabase.from('product_prices').upsert(part);
    if (error) throw toServiceError(error);
  }
  return result;
}

export async function importCustomers(rows: CustomerRow[]): Promise<ImportResult> {
  const result: ImportResult = { created: 0, updated: 0, errors: [] };
  const existing = await fetchAll((f, t) =>
    supabase.from('profiles').select('id, account_code').eq('role', 'customer').range(f, t),
  );
  const byCode = new Map(existing.map((c) => [c.account_code, c.id]));
  await eachLimited(rows, async ({ account_code, ...fields }) => {
    const id = byCode.get(account_code);
    if (!id) {
      result.errors.push({ row: 0, message: `${account_code}: müşteri bulunamadı (yeni müşteri Excel'le açılmaz)` });
      return;
    }
    // Tanımsız alanlar istekte gönderilmez (JSON'a girmez), mevcut bilgi korunur.
    if (Object.values(fields).every((v) => v === undefined)) return;
    const { error } = await supabase.from('profiles').update(fields).eq('id', id);
    if (error) result.errors.push({ row: 0, message: `${account_code}: ${error.message}` });
    else result.updated += 1;
  });
  return result;
}
