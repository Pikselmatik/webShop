import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useColors } from '@/hooks/useColors';

import { cn } from './cn';
import { Text } from './Text';

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger';

const container: Record<ButtonVariant, string> = {
  filled: 'bg-primary active:opacity-90',
  tonal: 'bg-secondary-container active:opacity-90',
  outlined: 'border border-outline bg-transparent active:bg-primary/10',
  text: 'bg-transparent active:bg-primary/10',
  danger: 'bg-error active:opacity-90',
};

const label: Record<ButtonVariant, string> = {
  filled: 'text-on-primary',
  tonal: 'text-on-secondary-container',
  outlined: 'text-primary',
  text: 'text-primary',
  danger: 'text-on-error',
};

const tokenFor: Record<ButtonVariant, 'on-primary' | 'on-secondary-container' | 'primary' | 'on-error'> = {
  filled: 'on-primary',
  tonal: 'on-secondary-container',
  outlined: 'primary',
  text: 'primary',
  danger: 'on-error',
};

export type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  variant?: ButtonVariant;
  icon?: ComponentProps<typeof MaterialIcons>['name'];
  loading?: boolean;
  className?: string;
};

export function Button({ title, variant = 'filled', icon, loading, disabled, className, ...props }: ButtonProps) {
  const c = useColors();
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      android_ripple={{ color: c.primary + '33' }}
      disabled={isDisabled}
      className={cn(
        'min-h-12 min-w-12 flex-row items-center justify-center gap-2 rounded-full px-6',
        container[variant],
        isDisabled && 'opacity-50',
        className,
      )}
      {...props}
    >
      {loading ? (
        <ActivityIndicator size="small" color={c[tokenFor[variant]]} />
      ) : icon ? (
        <MaterialIcons name={icon} size={18} color={c[tokenFor[variant]]} />
      ) : null}
      <Text variant="label-large" className={label[variant]}>
        {title}
      </Text>
    </Pressable>
  );
}
