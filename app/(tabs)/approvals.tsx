import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { OrderStatusChip } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Banner, Button, EmptyState, Loading, Pill, PressableCard, Screen, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { bumpCatalogVersion, bumpOrdersVersion, useOrdersVersion } from '@/hooks/useDataVersion';
import { useSession } from '@/hooks/useSession';
import { formatDate, formatPrice } from '@/services/format';
import { listOrders, setOrderStatus } from '@/services/orders';

/**
 * Satış temsilcisi: "Onayınızda bekleyen siparişler". Kendisine atanmış müşterilerin ve kendi girdiği,
 * durumu "Onay bekliyor" olan siparişler tek sayfada; buradan onaylanır veya detayına gidilir.
 */
export default function ApprovalsScreen() {
  const { can, session } = useSession();
  const allowed = can('orders.update_status');
  const [page, setPage] = useState(0);
  const version = useOrdersVersion();
  const orders = useAsync(
    () => (allowed ? listOrders({ status: 'pending', page }) : Promise.resolve(null)),
    [allowed, page, session?.user.id, version],
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!allowed) {
    return (
      <Screen>
        <PageHeader title="Onay bekleyenler" />
        <EmptyState icon="lock-outline" title="Bu sayfa satış temsilcileri içindir" />
      </Screen>
    );
  }

  const act = async (id: string, status: 'confirmed' | 'cancelled') => {
    setError(null);
    setBusy(id);
    try {
      await setOrderStatus(id, status);
      orders.reload();
      bumpOrdersVersion();
      // İptalde stok değişir; mağaza listeleri de yenilensin.
      bumpCatalogVersion();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Güncellenemedi');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <PageHeader
        title="Onayınızda bekleyen siparişler"
        subtitle={orders.data ? `${orders.data.total} sipariş onay bekliyor` : 'Müşterilerinizin onay bekleyen siparişleri'}
      />
      {error ? <Banner tone="error" message={error} className="mb-4" /> : null}
      {orders.loading && !orders.data ? <Loading /> : null}
      {orders.data && orders.data.items.length === 0 ? (
        <EmptyState icon="task-alt" title="Bekleyen sipariş yok" message="Müşterilerinizin yeni siparişleri burada görünür." />
      ) : null}
      <View className="gap-3">
        {orders.data?.items.map((o) => (
          <PressableCard
            key={o.id}
            variant="outlined"
            accessibilityRole="link"
            accessibilityLabel={`Sipariş ${o.id.slice(0, 8)} detayı`}
            onPress={() => router.push(`/orders/${o.id}`)}
            className="gap-3 p-5"
          >
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text variant="title-medium">{o.shipping_full_name}</Text>
              <OrderStatusChip status={o.status} />
            </View>
            <View className="flex-row flex-wrap items-center gap-2">
              <Text variant="body-small" className="text-on-surface-variant">
                #{o.id.slice(0, 8).toUpperCase()} · {formatDate(o.created_at)}
              </Text>
              {o.created_by === o.user_id ? <Pill label="Müşteri kendisi verdi" tone="warning" icon="person" /> : <Pill label="Sizin girdiğiniz" tone="neutral" icon="badge" />}
            </View>
            <Text variant="title-large" className="tracking-tight">
              {formatPrice(Number(o.total), o.currency)}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Button title="Onayla" icon="check" loading={busy === o.id} onPress={() => void act(o.id, 'confirmed')} />
              <Button title="İptal et" variant="outlined" disabled={busy === o.id} onPress={() => void act(o.id, 'cancelled')} />
              <Button title="Detay" variant="text" onPress={() => router.push(`/orders/${o.id}`)} />
            </View>
          </PressableCard>
        ))}
      </View>
      {orders.data && (orders.data.hasMore || page > 0) ? (
        <View className="mt-4 flex-row justify-between">
          <Button title="Önceki" variant="text" disabled={page === 0} onPress={() => setPage((p) => p - 1)} />
          <Button title="Sonraki" variant="text" disabled={!orders.data.hasMore} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}
    </Screen>
  );
}
