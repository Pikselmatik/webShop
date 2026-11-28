import type { Enums } from '@/types/database.types';

import { pageRange, type Page } from './catalog';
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
export const APPROVAL_STATUSES: ApprovalStatus[] = ['pending', 'approved', 'rejected'];

/** Yönetici: üye listesi (onay durumuna göre, en yeni önce, sayfalı). */
export async function listCustomers({
  status,
  page = 0,
  pageSize = 20,
}: { status?: ApprovalStatus; page?: number; pageSize?: number } = {}): Promise<Page<Profile>> {
  const [from, to] = pageRange(page, pageSize);
  let query = supabase
    .from('profiles')
    .select('*', { count: 'exact' })
    .eq('role', 'customer')
    .order('created_at', { ascending: false })
    .range(from, to);
  if (status) query = query.eq('approval_status', status);
  const { data, error, count } = await query;
  if (error) throw toServiceError(error);
  const total = count ?? data.length;
  return { items: data, total, page, pageSize, hasMore: from + data.length < total };
}

/** Yönetici: üyeyi onaylar veya reddeder (veritabanında set_customer_approval). */
export async function setCustomerApproval(userId: string, status: ApprovalStatus): Promise<void> {
  const { error } = await supabase.rpc('set_customer_approval', { p_user_id: userId, p_status: status });
  if (error) throw toServiceError(error);
}
