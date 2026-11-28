import { View } from 'react-native';

import { IconButton, Text } from '@/components/ui';
import { MAX_QUANTITY } from '@/hooks/cartReducer';

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = MAX_QUANTITY,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <View className="flex-row items-center self-start rounded-full border border-outline-variant">
      <IconButton
        icon="remove"
        accessibilityLabel="Azalt"
        disabled={value <= min}
        onPress={() => onChange(Math.max(min, value - 1))}
      />
      <Text variant="title-medium" className="min-w-10 text-center" accessibilityLabel={`Miktar ${value}`}>
        {value}
      </Text>
      <IconButton
        icon="add"
        accessibilityLabel="Artır"
        disabled={value >= max}
        onPress={() => onChange(Math.min(max, value + 1))}
      />
    </View>
  );
}
