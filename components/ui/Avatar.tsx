import { View } from 'react-native';

import { cn } from './cn';
import { Text } from './Text';

/** "Deniz Yılmaz" → "DY" (Türkçe büyük harf kurallarıyla). */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return '?';
  const last = parts.length > 1 ? parts[parts.length - 1] : undefined;
  const letters = last ? first.charAt(0) + last.charAt(0) : first.slice(0, 2);
  return letters.toLocaleUpperCase('tr-TR');
}

export function Avatar({
  name,
  size = 40,
  onTint,
  className,
}: {
  name?: string | null;
  size?: number;
  /** Renkli (pastel) bir kutunun üzerinde: beyaz zemin kullan */
  onTint?: boolean;
  className?: string;
}) {
  return (
    <View
      className={cn('items-center justify-center rounded-full', onTint ? 'bg-surface' : 'bg-promo-lilac', className)}
      style={{ width: size, height: size }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text variant={size >= 48 ? 'title-medium' : 'label-large'} className="text-on-promo">
        {initials(name)}
      </Text>
    </View>
  );
}
