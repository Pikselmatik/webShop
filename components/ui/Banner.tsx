import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import type { ColorToken } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';

import { cn } from './cn';
import { Text } from './Text';

type Tone = 'info' | 'error' | 'success' | 'warning';
type IconName = ComponentProps<typeof MaterialIcons>['name'];

const tones: Record<Tone, { bg: string; fg: string; icon: IconName; iconColor: ColorToken }> = {
  info: { bg: 'bg-primary-container', fg: 'text-on-primary-container', icon: 'info-outline', iconColor: 'on-primary-container' },
  error: { bg: 'bg-error-container', fg: 'text-on-error-container', icon: 'error-outline', iconColor: 'on-error-container' },
  success: { bg: 'bg-promo-mint', fg: 'text-on-promo', icon: 'check-circle-outline', iconColor: 'on-promo' },
  warning: { bg: 'bg-promo-butter', fg: 'text-on-promo', icon: 'schedule', iconColor: 'on-promo' },
};

export function Banner({
  tone = 'info',
  message,
  icon,
  action,
  className,
}: {
  tone?: Tone;
  message: string;
  icon?: IconName;
  /** Sağda gösterilecek buton vb. */
  action?: ReactNode;
  className?: string;
}) {
  const c = useColors();
  const t = tones[tone];
  return (
    <View
      accessible={!action}
      accessibilityRole="alert"
      className={cn('flex-row flex-wrap items-center gap-3 rounded-2xl px-4 py-3', t.bg, className)}
    >
      <MaterialIcons name={icon ?? t.icon} size={20} color={c[t.iconColor]} />
      <Text variant="body-medium" className={cn('min-w-48 flex-1', t.fg)}>
        {message}
      </Text>
      {action}
    </View>
  );
}
