import type { Enums, Tables } from '@/types/database.types';

import { pageRange, type Page } from './catalog';
import { toServiceError } from './errors';
import { supabase } from './supabase';

export type Order = Tables<'orders'>;
export type OrderItem = Tables<'order_items'>;
export type OrderStatus = Enums<'order_status'>;
export type OrderWithItems = Order & {
  items: (OrderItem & { product: { slug: string; image_url: string | null } | null })[];
  creator?: { full_name: string } | null;
};

export const ORDER_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export const orderStatusLabels: Record<OrderStatus, string> = {
  pending: 'Onay bekliyor',
  confirmed: 'Onaylandı',
  shipped: 'Kargoya verildi',
  delivered: 'Teslim edildi',
  cancelled: 'İptal edildi',
};

export type PlaceOrderItem = { productId: string; quantity: number };

/** Sipariş sunucuda oluşturulur: fiyat ve stok veritabanında kontrol edilir. */
export async function placeOrder(items: PlaceOrderItem[], note?: string): Promise<string> {
  if (items.length === 0) throw toServiceError({ message: 'Sepet boş' });
  const { data, error } = await supabase.rpc('place_order', {
    p_items: items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
    p_note: note ?? undefined,
  });
  if (error) throw toServiceError(error);
  return data;
}

/**
 * Satış temsilcisi atanmış müşterisi adına (yönetici herhangi bir müşteri adına) sipariş verir.
 * Yetki ve müşteri onayı veritabanında kontrol edilir; siparişi giren kişi created_by'a yazılır.
 */
export async function placeOrderForCustomer(customerId: string, items: PlaceOrderItem[], note?: string): Promise<string> {
  if (items.length === 0) throw toServiceError({ message: 'Sepet boş' });
  const { data, error } = await supabase.rpc('place_order_for_customer', {
    p_customer_id: customerId,
    p_items: items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
    p_note: note ?? undefined,
  });
  if (error) throw toServiceError(error);
  return data;
}

export type OrderWithCreator = Order & { creator: { full_name: string; role: string } | null };

export async function listOrders({
  page = 0,
  pageSize = 20,
  status,
  customerId,
}: { page?: number; pageSize?: number; status?: OrderStatus; customerId?: string } = {}): Promise<Page<OrderWithCreator>> {
  // RLS: müşteri yalnız kendi siparişlerini, temsilci kendi girdiklerini ve müşterilerininkini,
  // yönetici tümünü görür. Siparişi gireni (creator) yalnız yetkili olan görür; diğerlerinde null.
  const [from, to] = pageRange(page, pageSize);
  let query = supabase
    .from('orders')
    .select('*, creator:profiles!orders_created_by_fkey(full_name, role)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);
  if (status) query = query.eq('status', status);
  if (customerId) query = query.eq('user_id', customerId);
  const { data, error, count } = await query;
  if (error) throw toServiceError(error);
  const total = count ?? data.length;
  return { items: data, total, page, pageSize, hasMore: from + data.length < total };
}

export async function getOrder(id: string): Promise<OrderWithItems | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, items:order_items(*, product:products(slug, image_url)), creator:profiles!orders_created_by_fkey(full_name)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw toServiceError(error);
  return data;
}

export type StatusRequestState = Enums<'status_request_state'>;
export type StatusRequest = Tables<'order_status_requests'> & {
  requester?: { full_name: string } | null;
  order?: { id: string; shipping_full_name: string; total: number; currency: string; status: OrderStatus } | null;
};

export const statusRequestLabels: Record<StatusRequestState, string> = {
  pending: 'Yönetici onayı bekliyor',
  approved: 'Onaylandı: değişiklik yapılabilir',
  rejected: 'Reddedildi',
  used: 'Kullanıldı',
};

/**
 * Satış temsilcisi: sipariş durumunu günceller. "Onay bekliyor" dışındaki bir durumdan değişiklik için
 * önce yöneticinin onayladığı bir talep gerekir (veritabanında set_order_status).
 */
export async function setOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const { error } = await supabase.rpc('set_order_status', { p_order_id: orderId, p_status: status });
  if (error) throw toServiceError(error);
}

/** Satış temsilcisi: durum değişikliği için gerekçeli yönetici onayı talebi. */
export async function requestStatusChange(orderId: string, toStatus: OrderStatus, reason: string): Promise<string> {
  const trimmed = reason.trim();
  if (trimmed.length < 3) throw toServiceError({ message: 'Lütfen değişiklik gerekçesini yazın' });
  const { data, error } = await supabase.rpc('request_order_status_change', {
    p_order_id: orderId,
    p_to_status: toStatus,
    p_reason: trimmed,
  });
  if (error) throw toServiceError(error);
  return data;
}

/** Talepler: yönetici tümünü, temsilci kendi açtıklarını görür (RLS). En yeni önce. */
export async function listStatusRequests({
  state,
  orderId,
  page = 0,
  pageSize = 20,
}: { state?: StatusRequestState; orderId?: string; page?: number; pageSize?: number } = {}): Promise<Page<StatusRequest>> {
  const [from, to] = pageRange(page, pageSize);
  let query = supabase
    .from('order_status_requests')
    .select(
      '*, requester:profiles!order_status_requests_requested_by_fkey(full_name), order:orders(id, shipping_full_name, total, currency, status)',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false })
    .range(from, to);
  if (state) query = query.eq('state', state);
  if (orderId) query = query.eq('order_id', orderId);
  const { data, error, count } = await query;
  if (error) throw toServiceError(error);
  const total = count ?? data.length;
  return { items: data, total, page, pageSize, hasMore: from + data.length < total };
}

/** Yönetici: talebi onaylar veya reddeder. */
export async function decideStatusRequest(requestId: string, approve: boolean): Promise<void> {
  const { error } = await supabase.rpc('decide_order_status_request', { p_request_id: requestId, p_approve: approve });
  if (error) throw toServiceError(error);
}

/** Sipariş için temsilcinin yapabileceği şey: serbest değişiklik, onaylı tek değişiklik, talep gerekli, bekleyen talep. */
export type StatusEditMode = 'free' | 'approved' | 'needs-request' | 'request-pending';

export function statusEditMode(status: OrderStatus, requests: Pick<StatusRequest, 'state'>[]): StatusEditMode {
  if (status === 'pending') return 'free';
  if (requests.some((r) => r.state === 'approved')) return 'approved';
  if (requests.some((r) => r.state === 'pending')) return 'request-pending';
  return 'needs-request';
}
