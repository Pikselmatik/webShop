import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { OrderStatusChip } from '@/components/features';
import { Banner, Button, Chip, ChipRow, Loading, Pill, PressableCard, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { formatDate, formatPrice } from '@/services/format';
import { listOrders, ORDER_STATUSES, orderStatusLabels, type OrderStatus } from '@/services/orders';

/**
 * Yönetim > Siparişler: tüm siparişleri izleme. Müşterinin verdiği siparişi satış temsilcisi onaylar
 * veya iptal eder; temsilcinin aldığı sipariş doğrudan onaylıdır. Yönetici durumu değiştirmez.
 */
export function AdminOrders() {
  return <OrderList />;
}

function OrderList() {
  const [status, setStatus] = useState<OrderStatus | undefined>(undefined);
  const [page, setPage] = useState(0);
  const orders = useAsync(() => listOrders({ page, status }), [page, status]);

  return (
    <View className="gap-3">
      <Text variant="title-large">Siparişler</Text>
      <ChipRow>
        <Chip
          label="Tümü"
          selected={!status}
          onPress={() => {
            setStatus(undefined);
            setPage(0);
          }}
        />
        {ORDER_STATUSES.map((s) => (
          <Chip
            key={s}
            label={orderStatusLabels[s]}
            selected={status === s}
            onPress={() => {
              setStatus(s);
              setPage(0);
            }}
          />
        ))}
      </ChipRow>
      {orders.error ? <Banner tone="error" message={orders.error.message} /> : null}
      {orders.loading ? <Loading /> : null}
      {orders.data?.items.length === 0 ? <Text variant="body-medium">Sipariş yok.</Text> : null}
      {orders.data?.items.map((o) => (
        <PressableCard
          key={o.id}
          variant="outlined"
          accessibilityRole="link"
          onPress={() => router.push(`/orders/${o.id}`)}
          className="gap-3 p-5"
        >
          <View className="flex-row items-center justify-between">
            <Text variant="title-small">#{o.id.slice(0, 8).toUpperCase()}</Text>
            <OrderStatusChip status={o.status} />
          </View>
          <Text variant="body-medium">
            {o.shipping_full_name} · {o.shipping_phone}
            {o.account_code ? ` · Cari: ${o.account_code}` : ''}
          </Text>
          {o.created_by && o.created_by !== o.user_id ? (
            <Pill icon="badge" tone="primary" label={`Giren: ${o.creator?.full_name || 'Temsilci'}`} />
          ) : null}
          <Text variant="body-small" className="text-on-surface-variant">
            {formatDate(o.created_at)} · {formatPrice(Number(o.total), o.currency)}
          </Text>
        </PressableCard>
      ))}
      {orders.data && (orders.data.hasMore || page > 0) ? (
        <View className="flex-row justify-between">
          <Button title="Önceki" variant="text" disabled={page === 0} onPress={() => setPage((p) => p - 1)} />
          <Button title="Sonraki" variant="text" disabled={!orders.data.hasMore} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}
    </View>
  );
}
