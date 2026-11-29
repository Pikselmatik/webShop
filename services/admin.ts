import { z } from 'zod';

import type { Enums } from '@/types/database.types';

import { pageRange, sanitizeSearch, type Page } from './catalog';
import { customerProfileSchema, type CustomerProfileInput } from './validation';
import { toServiceError } from './errors';
import type { Profile } from './profile';
import { supabase } from './supabase';

/** Yönetici ürün düzenleme işlemleri. Yetki RLS ile veritabanında kontrol edilir. */
export async function updateProduct(
  productId: string,
  values: { stock?: number; is_active?: boolean },
): Promise<void> {
  const { error } = await supabase.from('products').update(values).eq('id', productId);
  if (error) throw toServiceError(error);
}

export async function updateProductPrice(productId: string, price: number): Promise<void> {
  if (!Number.isFinite(price) || price < 0) throw toServiceError({ message: 'Geçerli bir fiyat girin' });
  const { error } = await supabase
    .from('product_prices')
    .upsert({ product_id: productId, price: Math.round(price * 100) / 100 });
  if (error) throw toServiceError(error);
}

export type ApprovalStatus = Enums<'approval_status'>;
/** Rol anahtarı (roles.key): sistem rolleri ve yöneticinin oluşturduğu roller. */
export type UserRole = string;
export const APPROVAL_STATUSES: ApprovalStatus[] = ['pending', 'approved', 'rejected'];
/** Rol adları veritabanından (roles) gelir; yüklenene kadar sistem rolleri için yedek adlar. */
export const fallbackRoleLabels: Record<string, string> = {
  customer: 'Müşteri',
  sales_rep: 'Satış temsilcisi',
  admin: 'Yönetici',
};
export function roleLabel(key: string, names?: Record<string, string>): string {
  return names?.[key] ?? fallbackRoleLabels[key] ?? key;
}

export type MemberQuery = {
  role?: UserRole;
  status?: ApprovalStatus;
  /** Yalnız bu temsilciye atanmış müşteriler */
  salesRepId?: string;
  /** Yalnız personel (müşteri dışı roller) */
  staffOnly?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
};

/** Yönetici: üye listesi (rol / onay durumu / temsilci / arama filtreli, en yeni önce, sayfalı). */
export async function listMembers({
  role,
  status,
  salesRepId,
  staffOnly,
  search,
  page = 0,
  pageSize = 20,
}: MemberQuery = {}): Promise<Page<Profile>> {
  const [from, to] = pageRange(page, pageSize);
  let query = supabase
    .from('profiles')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);
  if (role) query = query.eq('role', role);
  if (staffOnly) query = query.neq('role', 'customer');
  if (status) query = query.eq('approval_status', status);
  if (salesRepId) query = query.eq('sales_rep_id', salesRepId);
  const term = search ? sanitizeSearch(search) : '';
  if (term) query = query.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%,account_code.ilike.%${term}%`);
  const { data, error, count } = await query;
  if (error) throw toServiceError(error);
  const total = count ?? data.length;
  return { items: data, total, page, pageSize, hasMore: from + data.length < total };
}

/** Geriye dönük uyumluluk: yalnız müşteriler. */
export function listCustomers(q: Omit<MemberQuery, 'role'> = {}): Promise<Page<Profile>> {
  return listMembers({ ...q, role: 'customer' });
}

/** Yönetici: satış temsilcileri (atama seçimi için; temsilci sayısı küçüktür). */
export async function listSalesReps(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'sales_rep')
    .order('full_name', { ascending: true })
    .range(0, 99);
  if (error) throw toServiceError(error);
  return data;
}

/** Yönetici: üyeyi onaylar veya reddeder (veritabanında set_customer_approval). */
export async function setCustomerApproval(userId: string, status: ApprovalStatus): Promise<void> {
  const { error } = await supabase.rpc('set_customer_approval', { p_user_id: userId, p_status: status });
  if (error) throw toServiceError(error);
}

/**
 * Yönetici: kullanıcının rolünü değiştirir. Veritabanı kuralları: personel olan kullanıcının temsilci
 * ataması kalkar; temsilcilikten çıkan kişinin müşterileri temsilcisiz kalır.
 */
export async function setMemberRole(userId: string, role: UserRole): Promise<void> {
  // Müşteri rolü sabittir: kimse müşteri yapılamaz, müşteri de personele çevrilemez (veritabanı da engeller).
  if (role === 'customer') throw toServiceError({ message: 'Kullanıcı müşteri yapılamaz; müşteriler siteden kayıt olur' });
  const { error } = await supabase.from('profiles').update({ role }).eq('id', userId);
  if (error) throw toServiceError(error);
}

/** Yönetici: temsilcinin uygulayabileceği azami iskonto oranı (%). */
export async function setDiscountLimit(userId: string, pct: number): Promise<void> {
  if (!Number.isFinite(pct) || pct < 0 || pct >= 100) throw toServiceError({ message: 'İskonto limiti 0 ile 99 arasında olmalı' });
  const { error } = await supabase
    .from('profiles')
    .update({ max_discount_pct: Math.round(pct * 100) / 100 })
    .eq('id', userId);
  if (error) throw toServiceError(error);
}

/** Yönetici: müşteriye satış temsilcisi atar (null: atamayı kaldırır). */
export async function assignSalesRep(customerId: string, salesRepId: string | null): Promise<void> {
  const { error } = await supabase.from('profiles').update({ sales_rep_id: salesRepId }).eq('id', customerId);
  if (error) throw toServiceError(error);
}

/** Yönetici: kategoriyi "popüler" olarak sabitler / kaldırır. */
export async function setCategoryFeatured(categoryId: string, featured: boolean): Promise<void> {
  const { error } = await supabase.from('categories').update({ is_featured: featured }).eq('id', categoryId);
  if (error) throw toServiceError(error);
}

export type CategoryStats = { categoryId: string; unitsSold: number; revenue: number; orderCount: number };

/** Yönetici: kategori bazında son 90 günün satışları. */
export async function getCategoryStats(): Promise<Record<string, CategoryStats>> {
  const { data, error } = await supabase.rpc('admin_category_stats');
  if (error) throw toServiceError(error);
  return Object.fromEntries(
    (data ?? []).map((r) => [
      r.category_id,
      {
        categoryId: r.category_id,
        unitsSold: Number(r.units_sold),
        revenue: Number(r.revenue),
        orderCount: Number(r.order_count),
      },
    ]),
  );
}

const num = z.coerce.number();

export const dashboardSchema = z.object({
  revenue_30d: num,
  revenue_prev_30d: num,
  orders_30d: num,
  open_orders: num,
  pending_orders: num,
  pending_approvals: num,
  customers: num,
  sales_reps: num,
  low_stock: num,
  daily: z.array(z.object({ day: z.string(), revenue: num, orders: num })),
  top_products: z.array(z.object({ product_id: z.string(), name: z.string(), units: num, revenue: num })),
  reps: z.array(
    z.object({ id: z.string(), full_name: z.string(), customers: num, revenue: num, orders: num }),
  ),
});

export type Dashboard = z.infer<typeof dashboardSchema>;

/** Yönetici genel bakış paneli (veritabanında admin_dashboard). */
export async function getDashboard(): Promise<Dashboard> {
  const { data, error } = await supabase.rpc('admin_dashboard');
  if (error) throw toServiceError(error);
  const parsed = dashboardSchema.safeParse(data);
  if (!parsed.success) throw toServiceError({ message: 'Panel verisi okunamadı' });
  return parsed.data;
}

/** Bu dönemin önceki döneme göre değişimi (%); önceki dönem 0 ise null. */
export function percentChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Yönetici: rol anahtarına göre kullanıcı sayıları (roller sayfası için). */
export async function countMembersByRole(): Promise<Record<string, number>> {
  const { data, error } = await supabase.from('profiles').select('role').range(0, 9999);
  if (error) throw toServiceError(error);
  const out: Record<string, number> = {};
  for (const r of data) out[r.role] = (out[r.role] ?? 0) + 1;
  return out;
}

/** Yönetici: tek üye (kullanıcı detay sayfası). */
export async function getMember(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw toServiceError(error);
  return data;
}

/** Üyenin giriş e-postası (yalnız üye görme izniyle; veritabanında member_email). */
export async function getMemberEmail(userId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('member_email', { p_user_id: userId });
  if (error) throw toServiceError(error);
  return data ?? null;
}

const accountCodeSchema = z
  .string()
  .trim()
  .min(1, 'Müşteri kodu boş olamaz')
  .max(40, 'Müşteri kodu en fazla 40 karakter')
  .regex(/^[A-Za-z0-9._-]+$/, 'Müşteri kodunda yalnız harf, rakam, nokta, tire ve alt çizgi olabilir');

/** Yönetici: müşteri kartını günceller (iletişim + vergi bilgileri ve benzersiz müşteri kodu). */
export async function updateCustomerCard(
  userId: string,
  input: CustomerProfileInput & { account_code: string },
): Promise<void> {
  const values = { ...customerProfileSchema.parse(input), account_code: accountCodeSchema.parse(input.account_code) };
  const { error } = await supabase.from('profiles').update(values).eq('id', userId);
  if (error) {
    if (error.code === '23505') throw toServiceError({ message: 'Bu müşteri kodu başka bir müşteride kullanılıyor' });
    throw toServiceError(error);
  }
}
