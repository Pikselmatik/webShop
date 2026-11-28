import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { OrderStatusChip } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Banner, Button, EmptyState, Loading, PressableCard, Screen, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useSession } from '@/hooks/useSession';
import { formatDate, formatPrice } from '@/services/format';
import { listOrders } from '@/services/orders';

export default function OrdersScreen() {
  const { isSignedIn } = useSession();
  const [page, setPage] = useState(0);
  const { data, loading, error } = useAsync(
    () => (isSignedIn ? listOrders({ page }) : Promise.resolve(null)),
    [isSignedIn, page],
  );

  if (!isSignedIn) {
    return (
      <Screen>
        <PageHeader back title="Siparişlerim" />
        <EmptyState
          icon="lock-outline"
          title="Giriş yapmanız gerekiyor"
          action={<Button title="Giriş yap" variant="dark" onPress={() => router.push('/auth/login')} />}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader back title="Siparişlerim" subtitle={data ? `${data.total} sipariş` : undefined} />
      {error ? <Banner tone="error" message={error.message} /> : null}
      {loading ? <Loading /> : null}
      {data && data.items.length === 0 ? <EmptyState icon="receipt-long" title="Henüz siparişiniz yok" /> : null}
      <View className="gap-3">
        {data?.items.map((o) => (
          <PressableCard
            key={o.id}
            variant="outlined"
            accessibilityRole="link"
            onPress={() => router.push(`/orders/${o.id}`)}
            className="gap-2 p-5"
          >
            <View className="flex-row items-center justify-between">
              <Text variant="title-small">#{o.id.slice(0, 8).toUpperCase()}</Text>
              <OrderStatusChip status={o.status} />
            </View>
            <Text variant="body-small" className="text-on-surface-variant">
              {formatDate(o.created_at)}
            </Text>
            <Text variant="title-large" className="tracking-tight">
              {formatPrice(Number(o.total), o.currency)}
            </Text>
          </PressableCard>
        ))}
      </View>
      {data ? (
        <View className="mt-4 flex-row justify-between">
          <Button title="Önceki" variant="text" disabled={page === 0} onPress={() => setPage((p) => p - 1)} />
          <Button title="Sonraki" variant="text" disabled={!data.hasMore} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}
    </Screen>
  );
}
