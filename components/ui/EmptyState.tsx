import type { ComponentProps, ReactNode } from 'react';
import { View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { useColors } from '@/hooks/useColors';

import { Text } from './Text';

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  const c = useColors();
  return (
    <View className="items-center justify-center gap-3 px-6 py-16">
      <View className="mb-2 h-20 w-20 items-center justify-center rounded-full bg-promo-sky">
        <MaterialIcons name={icon} size={36} color={c['on-promo']} />
      </View>
      <Text variant="title-large" className="text-center">
        {title}
      </Text>
      {message ? (
        <Text variant="body-medium" className="max-w-sm text-center text-on-surface-variant">
          {message}
        </Text>
      ) : null}
      {action ? <View className="pt-2">{action}</View> : null}
    </View>
  );
}
