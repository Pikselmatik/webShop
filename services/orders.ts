import type { Enums, Tables } from '@/types/database.types';

import { pageRange, type Page } from './catalog';
import { toServiceError } from './errors';
import { supabase } from './supabase';

export type Order = Tables<'orders'>;
export type OrderItem = Tables<'order_items'>;
export type OrderStatus = Enums<'order_status'>;
export type OrderWithItems = Order & { items: OrderItem[] };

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

export type OrderWithCreator = Order & { creator: { full_name: string; role: Enums<'user_role'> } | null };

export async function listOrders({
  page = 0,
  pageSize = 20,
  status,
}: { page?: number; pageSize?: number; status?: OrderStatus } = {}): Promise<Page<OrderWithCreator>> {
  // RLS: müşteri yalnız kendi siparişlerini, temsilci kendi girdiklerini ve müşterilerininkini,
  // yönetici tümünü görür. Siparişi gireni (creator) yalnız yetkili olan görür; diğerlerinde null.
  const [from, to] = pageRange(page, pageSize);
  let query = supabase
    .from('orders')
    .select('*, creator:profiles!orders_created_by_fkey(full_name, role)', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);
  if (status) query = query.eq('status', status);
  const { data, error, count } = await query;
  if (error) throw toServiceError(error);
  const total = count ?? data.length;
  return { items: data, total, page, pageSize, hasMore: from + data.length < total };
}

export async function getOrder(id: string): Promise<OrderWithItems | null> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, items:order_items(*)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw toServiceError(error);
  return data;
}

/** Yalnızca yönetici (RLS ile korunur). */
export async function updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
  const { data, error } = await supabase.from('orders').update({ status }).eq('id', id).select('*').single();
  if (error) throw toServiceError(error);
  return data;
}
