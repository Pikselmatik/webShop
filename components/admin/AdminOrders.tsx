import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { OrderStatusChip } from '@/components/features';
import { Banner, Button, Chip, ChipRow, Loading, Pill, PressableCard, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { bumpOrdersVersion, useOrdersVersion } from '@/hooks/useDataVersion';
import { useSession } from '@/hooks/useSession';
import { formatDate, formatPrice } from '@/services/format';
import { decideDiscountApproval, listOrders, ORDER_STATUSES, orderStatusLabels, type OrderStatus } from '@/services/orders';

/**
 * Yönetim > Siparişler: tüm siparişleri izleme. Müşterinin verdiği siparişi satış temsilcisi onaylar
 * veya iptal eder; temsilcinin aldığı sipariş doğrudan onaylıdır. Yönetici yalnız temsilcinin limitini
 * aşan iskontoları onaylar / reddeder.
 */
export function AdminOrders() {
  const { can } = useSession();
  return (
    <View className="gap-8">
      {can('orders.approve_discounts') ? <DiscountApprovals /> : null}
      <OrderList />
    </View>
  );
}

function DiscountApprovals() {
  const version = useOrdersVersion();
  const orders = useAsync(() => listOrders({ status: 'awaiting_approval', pageSize: 50 }), [version]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const decide = async (id: string, approve: boolean) => {
    setError(null);
    setBusy(id);
    try {
      await decideDiscountApproval(id, approve);
      bumpOrdersVersion();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'İşlem yapılamadı');
    } finally {
      setBusy(null);
    }
  };

  if (!orders.data?.items.length && !error) return null;
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-center gap-2">
        <Text variant="title-large">İskonto onayınızı bekleyenler</Text>
        <Pill tone="warning" label={`${orders.data?.total ?? 0} sipariş`} />
      </View>
      <Text variant="body-small" className="text-on-surface-variant">
        Temsilci limitini aşan iskonto uyguladı. Onaylarsanız sipariş onaylanır; reddederseniz iskontolar kaldırılır ve sipariş
        temsilcinin onayına döner.
      </Text>
      {error ? <Banner tone="error" message={error} /> : null}
      {orders.data?.items.map((o) => (
        <PressableCard
          key={o.id}
          variant="outlined"
          accessibilityRole="link"
          accessibilityLabel={`Sipariş ${o.id.slice(0, 8)} detayı`}
          onPress={() => router.push(`/orders/${o.id}`)}
          className="flex-row flex-wrap items-center gap-3 p-4"
        >
          <View className="min-w-48 flex-1">
            <Text variant="title-small">{o.shipping_full_name}</Text>
            <Text variant="body-small" className="text-on-surface-variant">
              #{o.id.slice(0, 8).toUpperCase()} · {formatDate(o.created_at)}
              {Number(o.discount_pct) > 0 ? ` · fatura altı %${Number(o.discount_pct)}` : ''}
            </Text>
          </View>
          <Text variant="title-small">{formatPrice(Number(o.total), o.currency)}</Text>
          <Button title="Onayla" icon="check" loading={busy === o.id} disabled={busy !== null} onPress={() => void decide(o.id, true)} />
          <Button title="Reddet" variant="outlined" disabled={busy !== null} onPress={() => void decide(o.id, false)} />
        </PressableCard>
      ))}
    </View>
  );
}

function OrderList() {
  const [status, setStatus] = useState<OrderStatus | undefined>(undefined);
  const [page, setPage] = useState(0);
  const version = useOrdersVersion();
  const orders = useAsync(() => listOrders({ page, status }), [page, status, version]);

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
