import type { ComponentProps } from 'react';
import { Pressable, type PressableProps } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useColors } from '@/hooks/useColors';

import { cn } from './cn';
import { Text } from './Text';

export type ChipProps = Omit<PressableProps, 'children'> & {
  label: string;
  selected?: boolean;
  icon?: ComponentProps<typeof MaterialIcons>['name'];
  /** Gri (filled) bir kartın içindeyse beyaz zemin kullan */
  onFilled?: boolean;
  className?: string;
};

/** Hap biçimli filtre çipi: seçili olan koyu "mürekkep" renkle dolar. */
export function Chip({ label, selected, icon, onFilled, className, ...props }: ChipProps) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      android_ripple={{ color: c.primary + '33' }}
      className={cn(
        'min-h-12 flex-row items-center gap-2 rounded-full px-5',
        selected
          ? 'bg-inverse-surface'
          : onFilled
            ? 'bg-surface active:bg-surface-container-high'
            : 'bg-surface-container-low active:bg-surface-container-high',
        className,
      )}
      {...props}
    >
      {icon ? <MaterialIcons name={icon} size={18} color={selected ? c['inverse-on-surface'] : c['on-surface-variant']} /> : null}
      <Text variant="label-large" className={selected ? 'text-inverse-on-surface' : 'text-on-surface-variant'}>
        {label}
      </Text>
    </Pressable>
  );
}
