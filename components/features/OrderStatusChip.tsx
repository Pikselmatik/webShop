import { View } from 'react-native';

import { Text, cn } from '@/components/ui';
import { orderStatusLabels, type OrderStatus } from '@/services/orders';

const tone: Record<OrderStatus, string> = {
  pending: 'bg-secondary-container',
  confirmed: 'bg-primary-container',
  shipped: 'bg-tertiary-container',
  delivered: 'bg-tertiary-container',
  cancelled: 'bg-error-container',
};

const fg: Record<OrderStatus, string> = {
  pending: 'text-on-secondary-container',
  confirmed: 'text-on-primary-container',
  shipped: 'text-on-tertiary-container',
  delivered: 'text-on-tertiary-container',
  cancelled: 'text-on-error-container',
};

export function OrderStatusChip({ status }: { status: OrderStatus }) {
  return (
    <View className={cn('self-start rounded-lg px-3 py-1', tone[status])}>
      <Text variant="label-medium" className={fg[status]}>
        {orderStatusLabels[status]}
      </Text>
    </View>
  );
}
