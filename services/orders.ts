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

export const ORDER_STATUSES: OrderStatus[] = ['pending', 'awaiting_approval', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export const orderStatusLabels: Record<OrderStatus, string> = {
  pending: 'Onay bekliyor',
  awaiting_approval: 'Yönetici onayında',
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

// ---------------------------------------------------------------------------
// Temsilci iskontosu
// ---------------------------------------------------------------------------

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export type DiscountLine = { id: string; listPrice: number; quantity: number };
export type DiscountPreview = {
  lines: { id: string; unitPrice: number; lineTotal: number; discountPct: number }[];
  listTotal: number;
  subtotal: number;
  total: number;
  /** Liste fiyatına göre toplam etkin iskonto (%) */
  effectivePct: number;
  /** Limit aşıldı: sipariş yönetici onayına gider */
  overLimit: boolean;
  /** Geçersiz oran (0'dan küçük veya 100 ve üstü) */
  invalid: boolean;
};

/**
 * Temsilcinin girdiği iskontoların anlık önizlemesi; veritabanındaki confirm_order_with_discounts ile
 * aynı hesap: her ürün iskontosu, fatura altı iskonto ve toplam etkin iskonto limiti aşmamalı.
 */
export function previewDiscounts(
  lines: DiscountLine[],
  itemPct: Record<string, number>,
  orderPct: number,
  limit: number,
): DiscountPreview {
  const valid = (p: number) => Number.isFinite(p) && p >= 0 && p < 100;
  let invalid = !valid(orderPct);
  let maxItem = 0;
  const out = lines.map((l) => {
    const raw = itemPct[l.id] ?? 0;
    if (!valid(raw)) invalid = true;
    const pct = valid(raw) ? round2(raw) : 0;
    maxItem = Math.max(maxItem, pct);
    const unitPrice = round2(l.listPrice * (1 - pct / 100));
    return { id: l.id, unitPrice, lineTotal: round2(unitPrice * l.quantity), discountPct: pct };
  });
  const listTotal = round2(lines.reduce((s, l) => s + l.listPrice * l.quantity, 0));
  const subtotal = round2(out.reduce((s, l) => s + l.lineTotal, 0));
  const op = valid(orderPct) ? round2(orderPct) : 0;
  const total = round2(subtotal * (1 - op / 100));
  const effectivePct = listTotal > 0 ? (1 - total / listTotal) * 100 : 0;
  const overLimit = maxItem > limit || op > limit || effectivePct > limit + 0.01;
  return { lines: out, listTotal, subtotal, total, effectivePct: round2(effectivePct), overLimit, invalid };
}

/** Temsilci: iskontolarla onaylar. Dönen durum "confirmed" ya da limit aşıldıysa "awaiting_approval". */
export async function confirmOrderWithDiscounts(
  orderId: string,
  itemPct: Record<string, number>,
  orderPct: number,
): Promise<OrderStatus> {
  const items = Object.fromEntries(Object.entries(itemPct).filter(([, v]) => v > 0));
  const { data, error } = await supabase.rpc('confirm_order_with_discounts', {
    p_order_id: orderId,
    p_item_discounts: items,
    p_order_discount: orderPct,
  });
  if (error) throw toServiceError(error);
  return data;
}

/** Yönetici: limit aşan iskontoyu onaylar (sipariş onaylanır) veya reddeder (iskonto sıfırlanır, temsilciye döner). */
export async function decideDiscountApproval(orderId: string, approve: boolean): Promise<void> {
  const { error } = await supabase.rpc('decide_discount_approval', { p_order_id: orderId, p_approve: approve });
  if (error) throw toServiceError(error);
}
