import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Avatar, Banner, Card, cn, Loading, Pill, PressableCard, Text, type CardVariant } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useColors } from '@/hooks/useColors';
import { ROOMY_WIDTH, useAppLayout } from '@/hooks/useIsWide';
import { getDashboard, percentChange } from '@/services/admin';
import { formatCompactPrice, formatPrice } from '@/services/format';

import { RevenueChart } from './RevenueChart';

type Icon = ComponentProps<typeof MaterialIcons>['name'];

function Stat({
  label,
  value,
  icon,
  tone,
  hint,
  onPress,
}: {
  label: string;
  value: string;
  icon: Icon;
  tone: CardVariant;
  hint?: ReactNode;
  onPress?: () => void;
}) {
  const c = useColors();
  const promo = tone.startsWith('promo-');
  const body = (
    <>
      <View className={cn('h-10 w-10 items-center justify-center rounded-full', promo ? 'bg-surface' : 'bg-surface-container-high')}>
        <MaterialIcons name={icon} size={20} color={c['on-surface']} />
      </View>
      <View className="gap-0.5">
        <Text variant="label-medium" className={promo ? 'text-on-promo/70' : 'text-on-surface-variant'}>
          {label}
        </Text>
        <Text variant="headline-small" className={cn('tracking-tight', promo ? 'text-on-promo' : '')}>
          {value}
        </Text>
      </View>
      {hint}
    </>
  );
  // Tıklanabilir kutular ilgili sekmeyi açar.
  return onPress ? (
    <PressableCard
      variant={tone}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      className="min-w-40 flex-1 gap-3 p-5"
    >
      {body}
    </PressableCard>
  ) : (
    <Card variant={tone} accessible accessibilityLabel={`${label}: ${value}`} className="min-w-40 flex-1 gap-3 p-5">
      {body}
    </Card>
  );
}

/** Yönetim > Genel bakış: son 30 günün özeti, günlük ciro, en çok satanlar ve temsilci performansı. */
export function AdminOverview({ onOpen }: { onOpen: (tab: 'members' | 'orders' | 'products') => void }) {
  const { data, loading, error } = useAsync(getDashboard, []);
  const { contentWidth } = useAppLayout();
  const roomy = contentWidth >= ROOMY_WIDTH;

  if (loading) return <Loading />;
  if (error || !data) return <Banner tone="error" message={error?.message ?? 'Panel yüklenemedi'} />;

  const change = percentChange(data.revenue_30d, data.revenue_prev_30d);

  return (
    <View className="gap-6">
      <View className="flex-row flex-wrap gap-4">
        <Stat
          tone="promo-sky"
          icon="payments"
          label="Ciro (son 30 gün)"
          value={formatCompactPrice(data.revenue_30d)}
          hint={
            change === null ? null : (
              <View className="flex-row flex-wrap items-center gap-2">
                <Pill
                  tone={change >= 0 ? 'success' : 'danger'}
                  icon={change >= 0 ? 'trending-up' : 'trending-down'}
                  label={`${change >= 0 ? '+' : ''}${change}%`}
                />
                <Text variant="body-small" className="text-on-promo/70">
                  önceki 30 güne göre
                </Text>
              </View>
            )
          }
        />
        <Stat tone="promo-mint" icon="receipt-long" label="Sipariş (son 30 gün)" value={String(data.orders_30d)} />
        <Stat
          tone="promo-butter"
          icon="pending-actions"
          label="Açık sipariş"
          value={String(data.open_orders)}
          hint={data.pending_orders ? <Pill tone="surface" label={`${data.pending_orders} onay bekliyor`} /> : null}
          onPress={() => onOpen('orders')}
        />
        <Stat
          tone="promo-peach"
          icon="how-to-reg"
          label="Onay bekleyen üye"
          value={String(data.pending_approvals)}
          onPress={() => onOpen('members')}
        />
      </View>

      <View className={roomy ? 'flex-row items-start gap-6' : 'gap-6'}>
        <Card variant="outlined" className={cn('gap-2 p-6', roomy && 'flex-[1.6]')}>
          <Text variant="title-large">Günlük ciro</Text>
          <RevenueChart data={data.daily} />
        </Card>

        <View className={cn('gap-4', roomy && 'flex-1')}>
          <View className="flex-row gap-4">
            <Stat tone="filled" icon="storefront" label="Müşteri" value={String(data.customers)} onPress={() => onOpen('members')} />
            <Stat tone="filled" icon="badge" label="Temsilci" value={String(data.sales_reps)} onPress={() => onOpen('members')} />
          </View>
          <Stat
            tone="filled"
            icon="inventory-2"
            label="Düşük stoklu ürün (< 20)"
            value={String(data.low_stock)}
            onPress={() => onOpen('products')}
          />
        </View>
      </View>

      <View className={roomy ? 'flex-row items-start gap-6' : 'gap-6'}>
        <Card variant="outlined" className={cn('gap-4 p-6', roomy && 'flex-1')}>
          <Text variant="title-large">En çok satanlar (30 gün)</Text>
          {data.top_products.length === 0 ? (
            <Text variant="body-medium" className="text-on-surface-variant">
              Henüz satış yok.
            </Text>
          ) : (
            data.top_products.map((p, i) => (
              <View key={p.product_id} className="flex-row items-center gap-3">
                <View className="h-8 w-8 items-center justify-center rounded-full bg-surface-container-high">
                  <Text variant="label-medium">{i + 1}</Text>
                </View>
                <View className="flex-1">
                  <Text variant="title-small" numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text variant="body-small" className="text-on-surface-variant">
                    {p.units} adet
                  </Text>
                </View>
                <Text variant="title-small">{formatPrice(p.revenue)}</Text>
              </View>
            ))
          )}
        </Card>

        <Card variant="outlined" className={cn('gap-4 p-6', roomy && 'flex-1')}>
          <Text variant="title-large">Satış temsilcileri (30 gün)</Text>
          {data.reps.length === 0 ? (
            <Text variant="body-medium" className="text-on-surface-variant">
              Satış temsilcisi yok. Üyeler sekmesinden bir kullanıcıyı temsilci yapabilirsiniz.
            </Text>
          ) : (
            data.reps.map((r) => (
              <View key={r.id} className="flex-row items-center gap-3">
                <Avatar name={r.full_name} />
                <View className="flex-1">
                  <Text variant="title-small" numberOfLines={1}>
                    {r.full_name || 'İsimsiz'}
                  </Text>
                  <Text variant="body-small" className="text-on-surface-variant">
                    {r.customers} müşteri · {r.orders} sipariş
                  </Text>
                </View>
                <Text variant="title-small">{formatPrice(r.revenue)}</Text>
              </View>
            ))
          )}
        </Card>
      </View>
    </View>
  );
}
