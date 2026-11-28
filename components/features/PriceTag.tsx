import { Link } from 'expo-router';
import { View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Text } from '@/components/ui';
import { useColors } from '@/hooks/useColors';
import { formatPrice } from '@/services/format';

export type PriceTagProps = {
  isSignedIn: boolean;
  price?: { price: number; currency: string };
  unit?: string;
  size?: 'small' | 'large';
};

/** structure.md: üye olmayanlar fiyatı göremez; yerine giriş çağrısı gösterilir. */
export function PriceTag({ isSignedIn, price, unit, size = 'small' }: PriceTagProps) {
  const c = useColors();
  if (!isSignedIn) {
    return (
      <Link href="/auth/login" accessibilityRole="link" className="min-h-12 justify-center">
        <View className="flex-row items-center gap-1">
          <MaterialIcons name="lock-outline" size={16} color={c.primary} />
          <Text variant="label-medium" className="text-primary">
            Fiyatı görmek için giriş yapın
          </Text>
        </View>
      </Link>
    );
  }
  if (!price) {
    return (
      <Text variant="label-medium" className="text-on-surface-variant">
        Fiyat bilgisi yok
      </Text>
    );
  }
  return (
    <Text variant={size === 'large' ? 'headline-small' : 'title-medium'} className="text-primary">
      {formatPrice(price.price, price.currency)}
      {unit ? (
        <Text variant="body-small" className="text-on-surface-variant">
          {' '}
          / {unit}
        </Text>
      ) : null}
    </Text>
  );
}
