import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import type { ColorToken } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';

import { cn } from './cn';
import { Text } from './Text';

export type ButtonVariant = 'filled' | 'dark' | 'tonal' | 'outlined' | 'text' | 'danger';
export type ButtonSize = 'md' | 'lg';

const container: Record<ButtonVariant, string> = {
  filled: 'bg-primary active:opacity-85',
  dark: 'bg-inverse-surface active:opacity-85',
  tonal: 'bg-surface-container-high active:bg-surface-container-highest',
  outlined: 'border border-outline-variant bg-surface active:bg-surface-container-low',
  text: 'bg-transparent active:bg-primary/10',
  danger: 'bg-error active:opacity-85',
};

const label: Record<ButtonVariant, string> = {
  filled: 'text-on-primary',
  dark: 'text-inverse-on-surface',
  tonal: 'text-on-surface',
  outlined: 'text-on-surface',
  text: 'text-primary',
  danger: 'text-on-error',
};

const tokenFor: Record<ButtonVariant, ColorToken> = {
  filled: 'on-primary',
  dark: 'inverse-on-surface',
  tonal: 'on-surface',
  outlined: 'on-surface',
  text: 'primary',
  danger: 'on-error',
};

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-12 px-6',
  lg: 'min-h-14 px-8',
};

export type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ComponentProps<typeof MaterialIcons>['name'];
  /** İkonu yazının sağına koyar (ör. "Devam et →"). */
  iconRight?: boolean;
  loading?: boolean;
  className?: string;
};

/** Hap (pill) biçimli buton. */
export function Button({
  title,
  variant = 'filled',
  size = 'md',
  icon,
  iconRight,
  loading,
  disabled,
  className,
  ...props
}: ButtonProps) {
  const c = useColors();
  const isDisabled = disabled || loading;
  const iconEl = loading ? (
    <ActivityIndicator size="small" color={c[tokenFor[variant]]} />
  ) : icon ? (
    <MaterialIcons name={icon} size={size === 'lg' ? 20 : 18} color={c[tokenFor[variant]]} />
  ) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      android_ripple={{ color: c.primary + '33' }}
      disabled={isDisabled}
      className={cn(
        'min-w-12 flex-row items-center justify-center gap-2 rounded-full',
        sizes[size],
        container[variant],
        isDisabled && 'opacity-50',
        className,
      )}
      {...props}
    >
      {iconRight ? null : iconEl}
      <Text variant={size === 'lg' ? 'title-medium' : 'label-large'} className={label[variant]}>
        {title}
      </Text>
      {iconRight ? iconEl : null}
    </Pressable>
  );
}
