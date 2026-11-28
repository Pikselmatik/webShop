import { Pressable, View, type PressableProps, type ViewProps } from 'react-native';

import { useColors } from '@/hooks/useColors';

import { cn } from './cn';

/**
 * elevated: beyaz yüzey + çok hafif gölge · filled: yumuşak gri yüzey ·
 * outlined: ince çerçeve · promo-*: pastel kampanya / kategori kutusu
 */
export type CardVariant =
  | 'elevated'
  | 'filled'
  | 'outlined'
  | 'promo-sky'
  | 'promo-mint'
  | 'promo-butter'
  | 'promo-peach'
  | 'promo-lilac';

const variants: Record<CardVariant, string> = {
  elevated: 'bg-surface shadow-sm shadow-black/5',
  filled: 'bg-surface-container-low',
  outlined: 'border border-outline-variant bg-surface',
  'promo-sky': 'bg-promo-sky',
  'promo-mint': 'bg-promo-mint',
  'promo-butter': 'bg-promo-butter',
  'promo-peach': 'bg-promo-peach',
  'promo-lilac': 'bg-promo-lilac',
};

export type CardProps = ViewProps & { variant?: CardVariant; className?: string };

export function Card({ variant = 'elevated', className, ...props }: CardProps) {
  return <View className={cn('overflow-hidden rounded-3xl', variants[variant], className)} {...props} />;
}

export type PressableCardProps = PressableProps & { variant?: CardVariant; className?: string };

export function PressableCard({ variant = 'elevated', className, ...props }: PressableCardProps) {
  const c = useColors();
  return (
    <Pressable
      android_ripple={{ color: c.primary + '22' }}
      className={cn('overflow-hidden rounded-3xl active:opacity-90', variants[variant], className)}
      {...props}
    />
  );
}
