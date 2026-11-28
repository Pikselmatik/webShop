import { useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Card, Chip, Pill, Text, TextField } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { formatDate } from '@/services/format';
import {
  listStatusRequests,
  ORDER_STATUSES,
  orderStatusLabels,
  requestStatusChange,
  setOrderStatus,
  statusEditMode,
  statusRequestLabels,
  type OrderStatus,
} from '@/services/orders';

const requestTone = { pending: 'warning', approved: 'success', rejected: 'danger', used: 'neutral' } as const;

/**
 * Satış temsilcisi: sipariş durumunu günceller.
 * "Onay bekliyor" durumundaki sipariş serbestçe değiştirilir; diğer durumlardan değişiklik için
 * gerekçeli talep açılır, yönetici onaylayınca durum bir kez değiştirilebilir.
 */
export function OrderStatusManager({
  orderId,
  status,
  onChanged,
}: {
  orderId: string;
  status: OrderStatus;
  onChanged: () => void;
}) {
  const requests = useAsync(() => listStatusRequests({ orderId, pageSize: 10 }), [orderId, status]);
  const [target, setTarget] = useState<OrderStatus | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const mode = statusEditMode(status, requests.data?.items ?? []);
  const options = ORDER_STATUSES.filter((s) => s !== status);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      await fn();
      setInfo(done);
      setTarget(null);
      setReason('');
      requests.reload();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'İşlem yapılamadı');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card variant="filled" className="gap-4 p-6">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text variant="title-medium">Sipariş durumunu güncelle</Text>
        <Pill
          tone={mode === 'free' || mode === 'approved' ? 'success' : mode === 'request-pending' ? 'warning' : 'neutral'}
          icon={mode === 'free' || mode === 'approved' ? 'lock-open' : 'lock-outline'}
          label={
            mode === 'free'
              ? 'Değiştirilebilir'
              : mode === 'approved'
                ? 'Yönetici onayladı: 1 değişiklik'
                : mode === 'request-pending'
                  ? 'Onay bekleniyor'
                  : 'Değişiklik onay gerektirir'
          }
        />
      </View>

      {mode === 'request-pending' ? (
        <Banner tone="warning" message="Durum değişikliği talebiniz yönetici onayı bekliyor. Onaylandığında durumu değiştirebilirsiniz." />
      ) : (
        <>
          <Text variant="body-small" className="text-on-surface-variant">
            {mode === 'needs-request'
              ? 'Bu sipariş daha önce işaretlendi. Değiştirmek için yeni durumu seçip gerekçe yazın; talep yöneticiye gider.'
              : 'Yeni durumu seçin.'}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {options.map((s) => (
              <Chip key={s} onFilled label={orderStatusLabels[s]} selected={target === s} onPress={() => setTarget(s)} />
            ))}
          </View>
          {mode === 'needs-request' ? (
            <TextField
              label="Gerekçe"
              required
              onFilled
              multiline
              value={reason}
              onChangeText={setReason}
              placeholder="Örn. teslimat adresi hatalı girildi, kargo geri döndü"
            />
          ) : null}
          <Button
            title={mode === 'needs-request' ? 'Yönetici onayına gönder' : target ? `"${orderStatusLabels[target]}" yap` : 'Durum seçin'}
            icon={mode === 'needs-request' ? 'send' : 'check'}
            disabled={!target || busy}
            loading={busy}
            className="self-start"
            onPress={() => {
              if (!target) return;
              if (mode === 'needs-request') {
                void run(() => requestStatusChange(orderId, target, reason), 'Talebiniz yöneticiye gönderildi.');
              } else {
                void run(() => setOrderStatus(orderId, target), 'Sipariş durumu güncellendi.');
              }
            }}
          />
        </>
      )}

      {error ? <Banner tone="error" message={error} /> : null}
      {info ? <Banner tone="success" message={info} /> : null}

      {requests.data && requests.data.items.length > 0 ? (
        <View className="gap-2 border-t border-outline-variant pt-4">
          <Text variant="label-large">Talep geçmişi</Text>
          {requests.data.items.map((r) => (
            <View key={r.id} className="gap-1">
              <View className="flex-row flex-wrap items-center gap-2">
                <Text variant="body-medium">
                  {orderStatusLabels[r.from_status]} → {orderStatusLabels[r.to_status]}
                </Text>
                <Pill label={statusRequestLabels[r.state]} tone={requestTone[r.state]} />
              </View>
              <Text variant="body-small" className="text-on-surface-variant">
                {formatDate(r.created_at)} · {r.reason}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
