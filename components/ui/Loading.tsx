import { ActivityIndicator, View } from 'react-native';

import { useColors } from '@/hooks/useColors';

export function Loading({ className }: { className?: string }) {
  const c = useColors();
  return (
    <View className={className ?? 'items-center justify-center py-12'} accessibilityLabel="Yükleniyor">
      <ActivityIndicator size="large" color={c.primary} />
    </View>
  );
}
