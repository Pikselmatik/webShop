import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import { cn } from './cn';

/**
 * Yatay kaydırılan çip / kutu satırı.
 *
 * Yatay ScrollView varsayılan olarak bulunduğu sütunda boş kalan yüksekliği doldurabiliyor;
 * altındaki içerik kısa olduğunda çipler dikine uzuyordu. `flexGrow: 0` ve `items-center`
 * satırı her zaman içeriği kadar yüksek tutar.
 */
export const chipRowStyle = { flexGrow: 0, flexShrink: 0 } as const;

export function ChipRow({ children, gap = 'gap-2', className }: { children: ReactNode; gap?: string; className?: string }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={chipRowStyle}
      className={className}
      contentContainerClassName={cn('items-center', gap)}
    >
      {children}
    </ScrollView>
  );
}
