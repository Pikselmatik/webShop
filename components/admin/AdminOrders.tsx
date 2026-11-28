import { useState } from 'react';
import { View } from 'react-native';

import { OrderStatusChip } from '@/components/features';
import { Banner, Button, Card, Chip, Loading, Pill, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { formatDate, formatPrice } from '@/services/format';
import { listOrders, ORDER_STATUSES, orderStatusLabels, updateOrderStatus, type OrderStatus } from '@/services/orders';

/** Yönetim > Siparişler: duruma göre filtre, durum değiştirme; temsilcinin girdiği siparişler işaretli. */
export function AdminOrders() {
  const [status, setStatus] = useState<OrderStatus | undefined>(undefined);
  const [page, setPage] = useState(0);
  const orders = useAsync(() => listOrders({ page, status }), [page, status]);
  const [error, setError] = useState<string | null>(null);

  const change = async (id: string, next: OrderStatus) => {
    setError(null);
    try {
      await updateOrderStatus(id, next);
      orders.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Güncellenemedi');
    }
  };

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        <Chip label="Tümü" selected={!status} onPress={() => { setStatus(undefined); setPage(0); }} />
        {ORDER_STATUSES.map((s) => (
          <Chip key={s} label={orderStatusLabels[s]} selected={status === s} onPress={() => { setStatus(s); setPage(0); }} />
        ))}
      </View>
      {error || orders.error ? <Banner tone="error" message={error ?? orders.error?.message ?? ''} /> : null}
      {orders.loading ? <Loading /> : null}
      {orders.data?.items.length === 0 ? <Text variant="body-medium">Sipariş yok.</Text> : null}
      {orders.data?.items.map((o) => (
        <Card key={o.id} variant="outlined" className="gap-3 p-5">
          <View className="flex-row items-center justify-between">
            <Text variant="title-small">#{o.id.slice(0, 8).toUpperCase()}</Text>
            <OrderStatusChip status={o.status} />
          </View>
          <Text variant="body-medium">
            {o.shipping_full_name} · {o.shipping_phone}
            {o.account_code ? ` · Cari: ${o.account_code}` : ''}
          </Text>
          {o.created_by && o.created_by !== o.user_id ? (
            <Pill
              icon="badge"
              tone="primary"
              label={`Giren: ${o.creator?.full_name || 'Temsilci'}${o.creator?.role === 'admin' ? ' (yönetici)' : ''}`}
            />
          ) : null}
          <Text variant="body-small" className="text-on-surface-variant">
            {formatDate(o.created_at)} · {formatPrice(Number(o.total), o.currency)}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {ORDER_STATUSES.filter((s) => s !== o.status).map((s) => (
              <Button key={s} title={orderStatusLabels[s]} variant={s === 'cancelled' ? 'text' : 'outlined'} onPress={() => change(o.id, s)} />
            ))}
          </View>
        </Card>
      ))}
      {orders.data ? (
        <View className="flex-row justify-between">
          <Button title="Önceki" variant="text" disabled={page === 0} onPress={() => setPage((p) => p - 1)} />
          <Button title="Sonraki" variant="text" disabled={!orders.data.hasMore} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}
    </View>
  );
}
