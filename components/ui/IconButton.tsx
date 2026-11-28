import type { ComponentProps } from 'react';
import { Pressable, type PressableProps, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useColors } from '@/hooks/useColors';
import type { ColorToken } from '@/constants/theme';

import { cn } from './cn';
import { Text } from './Text';

/** standard: şeffaf · tonal: yumuşak gri daire · filled: mavi daire · dark: koyu daire · surface: beyaz daire */
export type IconButtonVariant = 'standard' | 'tonal' | 'filled' | 'dark' | 'surface';

const containers: Record<IconButtonVariant, string> = {
  standard: 'active:bg-on-surface/10',
  tonal: 'bg-surface-container-low active:bg-surface-container-high',
  filled: 'bg-primary active:opacity-85',
  dark: 'bg-inverse-surface active:opacity-85',
  surface: 'bg-surface shadow-sm shadow-black/10 active:bg-surface-container-low',
};

const defaultColor: Record<IconButtonVariant, ColorToken> = {
  standard: 'on-surface-variant',
  tonal: 'on-surface',
  filled: 'on-primary',
  dark: 'inverse-on-surface',
  surface: 'on-surface',
};

export type IconButtonProps = Omit<PressableProps, 'children'> & {
  icon: ComponentProps<typeof MaterialIcons>['name'];
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  color?: ColorToken;
  /** Sağ üstte küçük sayı rozeti (ör. sepet adedi). */
  badge?: number;
  size?: number;
  className?: string;
};

export function IconButton({
  icon,
  variant = 'standard',
  color,
  badge,
  size = 22,
  disabled,
  className,
  ...props
}: IconButtonProps) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={4}
      android_ripple={{ color: c.primary + '33', borderless: true }}
      disabled={disabled}
      className={cn(
        'h-12 w-12 items-center justify-center rounded-full',
        containers[variant],
        disabled && 'opacity-40',
        className,
      )}
      {...props}
    >
      <MaterialIcons name={icon} size={size} color={c[color ?? defaultColor[variant]]} />
      {badge ? (
        <View className="absolute right-0.5 top-0.5 h-5 min-w-5 items-center justify-center rounded-full bg-tertiary px-1">
          <Text variant="label-small" className="text-on-tertiary">
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
