import { Pressable, View, type PressableProps, type ViewProps } from 'react-native';

import { useColors } from '@/hooks/useColors';

import { cn } from './cn';

type CardVariant = 'elevated' | 'filled' | 'outlined';

const variants: Record<CardVariant, string> = {
  elevated: 'bg-surface-container-low shadow-sm shadow-black/20',
  filled: 'bg-surface-container-highest',
  outlined: 'border border-outline-variant bg-surface',
};

export type CardProps = ViewProps & { variant?: CardVariant; className?: string };

export function Card({ variant = 'elevated', className, ...props }: CardProps) {
  return <View className={cn('overflow-hidden rounded-2xl', variants[variant], className)} {...props} />;
}

export type PressableCardProps = PressableProps & { variant?: CardVariant; className?: string };

export function PressableCard({ variant = 'elevated', className, ...props }: PressableCardProps) {
  const c = useColors();
  return (
    <Pressable
      android_ripple={{ color: c.primary + '22' }}
      className={cn('overflow-hidden rounded-2xl active:opacity-90', variants[variant], className)}
      {...props}
    />
  );
}
