import type { ComponentProps } from 'react';
import { Pressable, type PressableProps, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useColors } from '@/hooks/useColors';

import { cn } from './cn';
import { Text } from './Text';

export type FabProps = Omit<PressableProps, 'children'> & {
  icon: ComponentProps<typeof MaterialIcons>['name'];
  label?: string;
  badge?: number;
  className?: string;
};

/** M3 extended FAB, sağ alt köşede yüzer */
export function Fab({ icon, label, badge, className, ...props }: FabProps) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      android_ripple={{ color: c['on-primary-container'] + '33' }}
      className={cn(
        'absolute bottom-4 right-4 min-h-14 min-w-14 flex-row items-center justify-center gap-3 rounded-2xl bg-primary-container px-4 shadow-md shadow-black/30 active:opacity-90',
        className,
      )}
      {...props}
    >
      <MaterialIcons name={icon} size={24} color={c['on-primary-container']} />
      {label ? (
        <Text variant="label-large" className="text-on-primary-container">
          {label}
        </Text>
      ) : null}
      {badge ? (
        <View className="absolute -right-1 -top-1 min-w-5 items-center rounded-full bg-error px-1">
          <Text variant="label-small" className="text-on-error">
            {badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
