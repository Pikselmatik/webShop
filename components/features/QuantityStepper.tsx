import { View } from 'react-native';

import { cn, IconButton, Text } from '@/components/ui';
import { MAX_QUANTITY } from '@/hooks/cartReducer';

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = MAX_QUANTITY,
  className,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  className?: string;
}) {
  return (
    <View className={cn('flex-row items-center self-start rounded-full bg-surface-container-low p-1', className)}>
      <IconButton
        icon="remove"
        variant="surface"
        accessibilityLabel="Azalt"
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
        className="h-10 w-10"
      />
      <Text variant="title-medium" className="min-w-12 text-center" accessibilityLabel={`Miktar ${value}`}>
        {value}
      </Text>
      <IconButton
        icon="add"
        variant="surface"
        accessibilityLabel="Artır"
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
        className="h-10 w-10"
      />
    </View>
  );
}
