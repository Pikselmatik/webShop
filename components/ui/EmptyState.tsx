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
    <View className="items-center justify-center gap-3 px-6 py-12">
      <MaterialIcons name={icon} size={48} color={c['on-surface-variant']} />
      <Text variant="title-medium" className="text-center">
        {title}
      </Text>
      {message ? (
        <Text variant="body-medium" className="text-center text-on-surface-variant">
          {message}
        </Text>
      ) : null}
      {action}
    </View>
  );
}
