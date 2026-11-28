import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { OrderStatusChip } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Card, EmptyState, Loading, Screen, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { formatDate, formatPrice } from '@/services/format';
import { getOrder } from '@/services/orders';

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: order, loading } = useAsync(() => getOrder(id), [id]);

  if (loading) return <Loading />;
  if (!order) return <EmptyState icon="receipt-long" title="Sipariş bulunamadı" />;

  return (
    <Screen>
      <PageHeader back title={`Sipariş #${order.id.slice(0, 8).toUpperCase()}`} subtitle={formatDate(order.created_at)} />
      <View className="max-w-3xl gap-4">
        <OrderStatusChip status={order.status} />

        <Card variant="outlined" className="gap-3 p-6">
          {order.items.map((item) => (
            <View key={item.id} className="flex-row justify-between gap-3">
              <Text variant="body-medium" className="flex-1">
                {item.product_name} × {item.quantity}
              </Text>
              <Text variant="body-medium">{formatPrice(Number(item.line_total), order.currency)}</Text>
            </View>
          ))}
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
