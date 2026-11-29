import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { DiscountApprovalCard, OrderStatusChip, OrderStatusManager } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Card, EmptyState, Loading, Pill, Screen, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useOrdersVersion } from '@/hooks/useDataVersion';
import { useSession } from '@/hooks/useSession';
import { formatDate, formatPrice } from '@/services/format';
import { canDecideOrder, getOrder } from '@/services/orders';

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { can, isAdmin, profile } = useSession();
  const ordersVersion = useOrdersVersion();
  const { data: order, loading, reload } = useAsync(() => getOrder(id), [id, ordersVersion]);

  if (loading && !order) return <Loading />;
  if (!order) return <EmptyState icon="receipt-long" title="Sipariş bulunamadı" />;

  return (
    <Screen>
      <PageHeader back title={`Sipariş #${order.id.slice(0, 8).toUpperCase()}`} subtitle={formatDate(order.created_at)} />
      <View className="max-w-3xl gap-4">
        <View className="flex-row flex-wrap items-center gap-2">
          <OrderStatusChip status={order.status} />
          {order.creator?.full_name && order.created_by !== order.user_id ? (
            <Pill icon="badge" tone="primary" label={`Giren: ${order.creator.full_name}`} />
          ) : null}
        </View>
        {/* Müşterinin verdiği bekleyen sipariş temsilcinin onayına düşer; temsilcinin aldığı sipariş zaten onaylıdır. */}
        {!isAdmin && can('orders.update_status') && canDecideOrder(order) ? (
          <OrderStatusManager order={order} limit={Number(profile?.max_discount_pct ?? 0)} onChanged={reload} />
        ) : null}
        {order.status === 'awaiting_approval' && can('orders.approve_discounts') ? (
          <DiscountApprovalCard order={order} onChanged={reload} />
        ) : null}

        <Card variant="outlined" className="gap-3 p-6">
          <Text variant="title-medium">Ürünler ({order.items.length})</Text>
          {order.items.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="link"
              disabled={!item.product}
              onPress={() => item.product && router.push(`/product/${item.product.slug}`)}
              className="flex-row items-center gap-3 active:opacity-80"
            >
              <View className="h-14 w-14 overflow-hidden rounded-2xl bg-surface-container-low">
                {item.product?.image_url ? (
                  <Image source={item.product.image_url} contentFit="cover" style={{ width: '100%', height: '100%' }} />
                ) : null}
              </View>
              <View className="flex-1">
                <Text variant="title-small">{item.product_name}</Text>
                <Text variant="body-small" className="text-on-surface-variant">
                  {item.quantity} × {formatPrice(Number(item.unit_price), order.currency)}
                  {Number(item.discount_pct) > 0
                    ? ` (liste ${formatPrice(Number(item.list_price), order.currency)}, %${Number(item.discount_pct)} iskonto)`
                    : ''}
                </Text>
              </View>
              <Text variant="title-small">{formatPrice(Number(item.line_total), order.currency)}</Text>
            </Pressable>
          ))}
          {Number(order.discount_pct) > 0 ? (
            <View className="mt-2 flex-row items-center justify-between border-t border-outline-variant pt-4">
              <Text variant="body-medium">Fatura altı iskonto</Text>
              <Text variant="title-small">%{Number(order.discount_pct)}</Text>
            </View>
          ) : null}
          <View className="mt-2 flex-row items-center justify-between border-t border-outline-variant pt-4">
            <Text variant="title-medium">Toplam</Text>
            <Text variant="headline-small" className="tracking-tight">
              {formatPrice(Number(order.total), order.currency)}
            </Text>
          </View>
        </Card>

        <Card variant="filled" className="gap-1 p-6">
          <Text variant="title-medium" className="mb-1">Teslimat ve fatura bilgileri</Text>
          <Text variant="body-medium">{order.shipping_full_name}</Text>
          <Text variant="body-medium">{order.shipping_phone}</Text>
          <Text variant="body-medium">
            {order.shipping_address}, {order.shipping_country}
          </Text>
          {order.tax_number ? <Text variant="body-medium">Vergi no: {order.tax_number}</Text> : null}
          {order.account_code ? <Text variant="body-medium">Cari kimliği: {order.account_code}</Text> : null}
          {order.note ? <Text variant="body-medium">Not: {order.note}</Text> : null}
        </Card>
      </View>
    </Screen>
  );
}
