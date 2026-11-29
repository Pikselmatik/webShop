import type { ComponentProps } from 'react';
import type MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Pill, type PillTone } from '@/components/ui';
import { orderStatusLabels, type OrderStatus } from '@/services/orders';

const tone: Record<OrderStatus, PillTone> = {
  pending: 'warning',
  awaiting_approval: 'warning',
  confirmed: 'success',
  cancelled: 'danger',
};

const icon: Record<OrderStatus, ComponentProps<typeof MaterialIcons>['name']> = {
  pending: 'schedule',
  awaiting_approval: 'admin-panel-settings',
  confirmed: 'check',
  cancelled: 'close',
};

export function OrderStatusChip({ status }: { status: OrderStatus }) {
  return <Pill label={orderStatusLabels[status]} tone={tone[status]} icon={icon[status]} />;
}
