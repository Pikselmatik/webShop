import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { OrderStatusChip } from '@/components/features';
import { Banner, Button, Card, Chip, ChipRow, Loading, Pill, PressableCard, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { formatDate, formatPrice } from '@/services/format';
import {
  decideStatusRequest,
  listOrders,
  listStatusRequests,
  ORDER_STATUSES,
  orderStatusLabels,
  statusRequestLabels,
  type OrderStatus,
  type StatusRequestState,
} from '@/services/orders';

const requestTone = { pending: 'warning', approved: 'success', rejected: 'danger', used: 'neutral' } as const;
const REQUEST_FILTERS: StatusRequestState[] = ['pending', 'approved', 'rejected', 'used'];

/**
 * Yönetim > Siparişler. Durumu satış temsilcisi günceller; yönetici burada yalnız
 * "durum değişikliği" taleplerini onaylar / reddeder ve siparişleri izler.
 */
export function AdminOrders() {
  return (
    <View className="gap-8">
      <StatusRequests />
      <OrderList />
    </View>
  );
}

function StatusRequests() {
  const [state, setState] = useState<StatusRequestState>('pending');
  const requests = useAsync(() => listStatusRequests({ state }), [state]);
  const [error, setError] = useState<string | null>(null);

  const decide = async (id: string, approve: boolean) => {
    setError(null);
    try {
      await decideStatusRequest(id, approve);
      requests.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'İşlem yapılamadı');
    }
  };

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text variant="title-large">Durum değişikliği talepleri</Text>
        {state === 'pending' && requests.data ? (
          <Pill tone={requests.data.total ? 'warning' : 'neutral'} label={`${requests.data.total} bekleyen`} />
        ) : null}
      </View>
      <Text variant="body-small" className="text-on-surface-variant">
        Satış temsilcisi daha önce işaretlenmiş bir siparişin durumunu değiştirmek istediğinde talep buraya gelir. Onaylarsanız
        temsilci durumu bir kez değiştirebilir.
      </Text>
      <ChipRow>
        {REQUEST_FILTERS.map((s) => (
          <Chip key={s} label={statusRequestLabels[s]} selected={state === s} onPress={() => setState(s)} />
        ))}
      </ChipRow>
      {error || requests.error ? <Banner tone="error" message={error ?? requests.error?.message ?? ''} /> : null}
      {requests.loading ? <Loading /> : null}
      {requests.data?.items.length === 0 ? (
        <Text variant="body-medium" className="text-on-surface-variant">
          Bu durumda talep yok.
        </Text>
      ) : null}
      {requests.data?.items.map((r) => (
        <Card key={r.id} variant="outlined" className="gap-3 p-5">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text variant="title-small">
              #{r.order_id.slice(0, 8).toUpperCase()} · {r.order?.shipping_full_name ?? ''}
            </Text>
            <Pill label={statusRequestLabels[r.state]} tone={requestTone[r.state]} />
          </View>
          <View className="flex-row flex-wrap items-center gap-2">
            <OrderStatusChip status={r.from_status} />
            <Text variant="body-medium">→</Text>
            <OrderStatusChip status={r.to_status} />
          </View>
          <Text variant="body-medium">Gerekçe: {r.reason}</Text>
          <Text variant="body-small" className="text-on-surface-variant">
            {r.requester?.full_name ?? 'Temsilci'} · {formatDate(r.created_at)}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {r.state === 'pending' ? (
              <>
                <Button title="Onayla" icon="check" onPress={() => void decide(r.id, true)} />
                <Button title="Reddet" variant="outlined" onPress={() => void decide(r.id, false)} />
              </>
            ) : null}
            <Button title="Siparişi aç" variant="text" onPress={() => router.push(`/orders/${r.order_id}`)} />
          </View>
        </Card>
      ))}
    </View>
  );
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
