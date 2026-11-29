import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Card, Text, TextField } from '@/components/ui';
import { bumpOrdersVersion } from '@/hooks/useDataVersion';
import { formatPrice } from '@/services/format';
import {
  confirmOrderWithDiscounts,
  decideDiscountApproval,
  previewDiscounts,
  setOrderStatus,
  type OrderWithItems,
} from '@/services/orders';

/** "3,5" → 3.5; boş → 0; sayı değilse NaN (önizleme geçersiz sayar). */
export function parsePct(text: string): number {
  const t = text.trim().replace(',', '.');
  if (!t) return 0;
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

const pctLabel = (n: number) => `%${n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })}`;

/**
 * Satış temsilcisi: müşterisinin bekleyen siparişini onaylar veya iptal eder. Onaylarken ürün bazında
 * ve / veya fatura altı iskonto uygulayabilir. Yöneticinin tanımladığı limit aşılırsa anlık uyarı
 * gösterilir ve buton "Yönetici onayına gönder" olur.
 */
export function OrderStatusManager({
  order,
  limit,
  onChanged,
}: {
  order: OrderWithItems;
  limit: number;
  onChanged: () => void;
}) {
  const [itemText, setItemText] = useState<Record<string, string>>({});
  const [orderText, setOrderText] = useState('');
  const [busy, setBusy] = useState<'confirm' | 'cancel' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const itemPct = useMemo(
    () => Object.fromEntries(Object.entries(itemText).map(([id, t]) => [id, parsePct(t)])),
    [itemText],
  );
  const orderPct = parsePct(orderText);
  const preview = previewDiscounts(
    order.items.map((i) => ({ id: i.id, listPrice: Number(i.list_price), quantity: i.quantity })),
    itemPct,
    orderPct,
    limit,
  );
  const hasDiscount = preview.total < preview.listTotal;

  const run = async (kind: 'confirm' | 'cancel') => {
    setError(null);
    setInfo(null);
    setBusy(kind);
    try {
      if (kind === 'cancel') await setOrderStatus(order.id, 'cancelled');
      else {
        const status = await confirmOrderWithDiscounts(order.id, itemPct, orderPct || 0);
        if (status === 'awaiting_approval') setInfo('Sipariş yönetici onayına gönderildi.');
      }
      bumpOrdersVersion();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'İşlem yapılamadı');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card variant="filled" className="gap-4 p-6">
      <View className="gap-1">
        <Text variant="title-medium">Onayınızda bekleyen sipariş</Text>
        <Text variant="body-small" className="text-on-surface-variant">
          İsterseniz ürün bazında veya fatura altı iskonto uygulayın. İskonto limitiniz {pctLabel(limit)}. Karar sonradan
          değiştirilemez; iptal edilen ürünler stoğa döner.
        </Text>
      </View>

      <View className="gap-3">
        {order.items.map((item) => {
          const line = preview.lines.find((l) => l.id === item.id);
          return (
            <View key={item.id} className="flex-row flex-wrap items-center gap-3 rounded-2xl bg-surface p-3">
              <View className="min-w-40 flex-1">
                <Text variant="title-small" numberOfLines={1}>
                  {item.product_name}
                </Text>
                <Text variant="body-small" className="text-on-surface-variant">
                  {item.quantity} × {formatPrice(Number(item.list_price), order.currency)}
                  {line && line.discountPct > 0 ? ` → ${formatPrice(line.unitPrice, order.currency)}` : ''}
                </Text>
              </View>
              <View className="w-28">
                <TextField
                  label="İskonto %"
                  value={itemText[item.id] ?? ''}
                  onChangeText={(t) => setItemText((v) => ({ ...v, [item.id]: t }))}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  accessibilityLabel={`${item.product_name} iskonto yüzdesi`}
                />
              </View>
              <Text variant="title-small" className="min-w-24 text-right">
                {formatPrice(line?.lineTotal ?? Number(item.line_total), order.currency)}
              </Text>
            </View>
          );
        })}
      </View>

      <View className="flex-row flex-wrap items-end gap-4">
        <View className="w-44">
          <TextField
            label="Fatura altı iskonto %"
            value={orderText}
            onChangeText={setOrderText}
            keyboardType="decimal-pad"
            placeholder="0"
          />
        </View>
        <View className="min-w-48 flex-1 items-end gap-0.5">
          {hasDiscount ? (
            <Text variant="body-small" className="text-on-surface-variant line-through">
              {formatPrice(preview.listTotal, order.currency)}
            </Text>
          ) : null}
          <Text variant="headline-small" className="tracking-tight">
            {formatPrice(preview.total, order.currency)}
          </Text>
          {hasDiscount ? (
            <Text variant="body-small" className="text-on-surface-variant">
              Toplam iskonto {pctLabel(preview.effectivePct)}
            </Text>
          ) : null}
        </View>
      </View>

      {preview.invalid ? <Banner tone="error" message="İskonto oranı 0 ile 99,99 arasında bir sayı olmalı." /> : null}
      {!preview.invalid && preview.overLimit ? (
        <Banner
          tone="warning"
          message={`İskonto limitiniz ${pctLabel(limit)}. Bu iskontoyla sipariş yönetici onayına gönderilecek; yönetici onaylarsa sipariş onaylanır.`}
        />
      ) : null}

      <View className="flex-row flex-wrap gap-3">
        <Button
          title={preview.overLimit ? 'Yönetici onayına gönder' : 'Onayla'}
          icon={preview.overLimit ? 'send' : 'check'}
          loading={busy === 'confirm'}
          disabled={busy !== null || preview.invalid}
          onPress={() => void run('confirm')}
        />
        <Button
          title="İptal et"
          icon="close"
          variant="outlined"
          loading={busy === 'cancel'}
          disabled={busy !== null}
          onPress={() => void run('cancel')}
        />
      </View>
      {error ? <Banner tone="error" message={error} /> : null}
      {info ? <Banner tone="success" message={info} /> : null}
    </Card>
  );
}

/** Yönetici: temsilcinin limitini aşan iskontolu siparişi onaylar veya reddeder. */
export function DiscountApprovalCard({ order, onChanged }: { order: OrderWithItems; onChanged: () => void }) {
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const listTotal = order.items.reduce((s, i) => s + Number(i.list_price) * i.quantity, 0);
  const effective = listTotal > 0 ? (1 - Number(order.total) / listTotal) * 100 : 0;

  const decide = async (approve: boolean) => {
    setError(null);
    setBusy(approve ? 'approve' : 'reject');
    try {
      await decideDiscountApproval(order.id, approve);
      bumpOrdersVersion();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'İşlem yapılamadı');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card variant="promo-butter" className="gap-3 p-6">
      <Text variant="title-medium" className="text-on-promo">
        İskonto onayınızı bekliyor
      </Text>
      <Text variant="body-medium" className="text-on-promo/80">
        Liste toplamı {formatPrice(listTotal, order.currency)}, iskontolu toplam {formatPrice(Number(order.total), order.currency)} (
        {pctLabel(Math.round(effective * 100) / 100)} iskonto
        {Number(order.discount_pct) > 0 ? `, fatura altı ${pctLabel(Number(order.discount_pct))}` : ''}). Onaylarsanız sipariş
        onaylanır; reddederseniz iskontolar kaldırılır ve sipariş yeniden temsilcinin onayına düşer.
      </Text>
      <View className="flex-row flex-wrap gap-3">
        <Button title="İskontoyu onayla" icon="check" variant="dark" loading={busy === 'approve'} disabled={busy !== null} onPress={() => void decide(true)} />
        <Button title="Reddet" variant="outlined" loading={busy === 'reject'} disabled={busy !== null} onPress={() => void decide(false)} />
      </View>
      {error ? <Banner tone="error" message={error} /> : null}
    </Card>
  );
}
