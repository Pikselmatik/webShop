import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { formatPrice, formatShortDay } from '@/services/format';

export type DailyPoint = { day: string; revenue: number; orders: number };

/** Çubuk yüksekliği (px): en büyük değere göre ölçeklenir; sıfırdan büyük değerler en az 4px görünür. */
export function barHeight(value: number, max: number, height: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(4, Math.round((value / max) * height));
}

/**
 * Son 30 günün günlük cirosu: tek seri, tek renk (`chart-1`), lejant yok (başlık seriyi adlandırır).
 * Fareyle üzerine gelince / dokununca o günün tutarı ve sipariş sayısı üstte gösterilir.
 */
export function RevenueChart({ data, height = 140 }: { data: DailyPoint[]; height?: number }) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(0, ...data.map((d) => d.revenue));
  const active = selected !== null ? data[selected] : undefined;
  const total = data.reduce((n, d) => n + d.revenue, 0);
  const first = data[0];
  const last = data[data.length - 1];

  return (
    <View className="gap-3">
      <View className="min-h-12 justify-end">
        {active ? (
          <>
            <Text variant="label-medium" className="text-on-surface-variant">
              {formatShortDay(active.day)} · {active.orders} sipariş
            </Text>
            <Text variant="title-large">{formatPrice(active.revenue)}</Text>
          </>
        ) : (
          <>
            <Text variant="label-medium" className="text-on-surface-variant">
              30 günlük toplam
            </Text>
            <Text variant="title-large">{formatPrice(total)}</Text>
          </>
        )}
      </View>

      <View
        className="flex-row items-end border-b border-outline-variant"
        style={{ height, gap: 2 }}
        accessibilityRole="image"
        accessibilityLabel={`Son 30 günlük ciro grafiği, toplam ${formatPrice(total)}`}
      >
        {data.map((d, i) => (
          <Pressable
            key={d.day}
            accessibilityRole="button"
            accessibilityLabel={`${formatShortDay(d.day)}: ${formatPrice(d.revenue)}, ${d.orders} sipariş`}
            onPress={() => setSelected(i === selected ? null : i)}
            onHoverIn={() => setSelected(i)}
            onHoverOut={() => setSelected(null)}
            className="h-full flex-1 justify-end"
          >
            <View
              className={selected === i ? 'bg-on-surface' : 'bg-chart-1'}
              style={{ height: barHeight(d.revenue, max, height - 8), borderTopLeftRadius: 4, borderTopRightRadius: 4 }}
            />
          </Pressable>
        ))}
      </View>

      {first && last ? (
        <View className="flex-row justify-between">
          <Text variant="label-small" className="text-on-surface-variant">
            {formatShortDay(first.day)}
          </Text>
          <Text variant="label-small" className="text-on-surface-variant">
            {formatShortDay(last.day)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
