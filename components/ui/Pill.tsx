import type { ComponentProps } from 'react';
import { View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import type { ColorToken } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';

import { cn } from './cn';
import { Text } from './Text';

export type PillTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'surface' | 'dark';

const tones: Record<PillTone, [string, string, ColorToken]> = {
  neutral: ['bg-surface-container-high', 'text-on-surface-variant', 'on-surface-variant'],
  primary: ['bg-primary-container', 'text-on-primary-container', 'on-primary-container'],
  success: ['bg-promo-mint', 'text-on-promo', 'on-promo'],
  warning: ['bg-promo-butter', 'text-on-promo', 'on-promo'],
  danger: ['bg-error-container', 'text-on-error-container', 'on-error-container'],
  surface: ['bg-surface', 'text-on-surface', 'on-surface'],
  dark: ['bg-inverse-surface', 'text-inverse-on-surface', 'inverse-on-surface'],
};

/** Küçük, etkileşimsiz durum / etiket hapı. */
export function Pill({
  label,
  tone = 'neutral',
  icon,
  className,
}: {
  label: string;
  tone?: PillTone;
  icon?: ComponentProps<typeof MaterialIcons>['name'];
  className?: string;
}) {
  const c = useColors();
  const [bg, fg, iconColor] = tones[tone];
  return (
    <View className={cn('flex-row items-center gap-1 self-start rounded-full px-3 py-1', bg, className)}>
      {icon ? <MaterialIcons name={icon} size={14} color={c[iconColor]} /> : null}
      <Text variant="label-medium" className={fg} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
