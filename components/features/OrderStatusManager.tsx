import { useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Card, Text } from '@/components/ui';
import { setOrderStatus } from '@/services/orders';

/**
 * Satış temsilcisi: müşterisinin verdiği bekleyen siparişi onaylar veya iptal eder. Karar kesindir.
 * (Gösterilip gösterilmeyeceğine çağıran `canDecideOrder` ile karar verir.)
 */
export function OrderStatusManager({ orderId, onChanged }: { orderId: string; onChanged: () => void }) {
  const [busy, setBusy] = useState<'confirmed' | 'cancelled' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decide = async (status: 'confirmed' | 'cancelled') => {
    setError(null);
    setBusy(status);
    try {
      await setOrderStatus(orderId, status);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'İşlem yapılamadı');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card variant="filled" className="gap-4 p-6">
      <Text variant="title-medium">Onayınızda bekleyen sipariş</Text>
      <Text variant="body-small" className="text-on-surface-variant">
        Siparişi onaylayın veya iptal edin. Karar sonradan değiştirilemez; iptal edilen ürünler stoğa döner.
      </Text>
      <View className="flex-row flex-wrap gap-3">
        <Button title="Onayla" icon="check" loading={busy === 'confirmed'} disabled={busy !== null} onPress={() => void decide('confirmed')} />
        <Button
          title="İptal et"
          icon="close"
          variant="outlined"
          loading={busy === 'cancelled'}
          disabled={busy !== null}
          onPress={() => void decide('cancelled')}
        />
      </View>
      {error ? <Banner tone="error" message={error} /> : null}
    </Card>
  );
}
