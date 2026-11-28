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

/**
 * Satış temsilcisi: müşterisinin bekleyen siparişini onaylar ("confirmed") veya iptal eder ("cancelled").
 * Karar kesindir; iptalde ürünler stoğa döner. Temsilcinin aldığı sipariş zaten onaylı başlar.
 */
export async function setOrderStatus(orderId: string, status: 'confirmed' | 'cancelled'): Promise<void> {
  const { error } = await supabase.rpc('set_order_status', { p_order_id: orderId, p_status: status });
  if (error) throw toServiceError(error);
}

/** Temsilci bu siparişi onaylayabilir / iptal edebilir mi: bekleyen ve müşterinin kendi verdiği sipariş. */
export function canDecideOrder(order: Pick<Order, 'status' | 'user_id' | 'created_by'>): boolean {
  return order.status === 'pending' && (order.created_by === null || order.created_by === order.user_id);
}
