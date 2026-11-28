import type { ComponentProps } from 'react';
import { Pressable, type PressableProps } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useColors } from '@/hooks/useColors';
import type { ColorToken } from '@/constants/theme';

import { cn } from './cn';

export type IconButtonProps = Omit<PressableProps, 'children'> & {
  icon: ComponentProps<typeof MaterialIcons>['name'];
  accessibilityLabel: string;
  color?: ColorToken;
  className?: string;
};

export function IconButton({ icon, color = 'on-surface-variant', disabled, className, ...props }: IconButtonProps) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={4}
      android_ripple={{ color: c.primary + '33', borderless: true }}
      disabled={disabled}
      className={cn(
        'h-12 w-12 items-center justify-center rounded-full active:bg-on-surface/10',
        disabled && 'opacity-40',
        className,
      )}
      {...props}
    >
      <MaterialIcons name={icon} size={24} color={c[color]} />
    </Pressable>
  );
}
