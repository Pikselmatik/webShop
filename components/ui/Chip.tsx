import { Pressable, type PressableProps } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useColors } from '@/hooks/useColors';

import { cn } from './cn';
import { Text } from './Text';

export type ChipProps = Omit<PressableProps, 'children'> & { label: string; selected?: boolean; className?: string };

/** M3 filter chip */
export function Chip({ label, selected, className, ...props }: ChipProps) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      android_ripple={{ color: c.primary + '33' }}
      className={cn(
        'min-h-12 flex-row items-center gap-1 rounded-lg border px-4',
        selected ? 'border-secondary-container bg-secondary-container' : 'border-outline bg-transparent active:bg-on-surface/10',
        className,
      )}
      {...props}
    >
      {selected ? <MaterialIcons name="check" size={18} color={c['on-secondary-container']} /> : null}
      <Text variant="label-large" className={selected ? 'text-on-secondary-container' : 'text-on-surface-variant'}>
        {label}
      </Text>
    </Pressable>
  );
}
