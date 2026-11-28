import { Link } from 'expo-router';
import { View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Text } from '@/components/ui';
import { useColors } from '@/hooks/useColors';
import { formatPrice } from '@/services/format';

/** anon: üye değil · pending: giriş yapmış, yönetici onayı bekliyor · approved: fiyat görür */
export type PriceAccess = 'anon' | 'pending' | 'approved';

export function priceAccess(isSignedIn: boolean, isApproved: boolean): PriceAccess {
  if (!isSignedIn) return 'anon';
  return isApproved ? 'approved' : 'pending';
}

export type PriceTagProps = {
  access: PriceAccess;
  price?: { price: number; currency: string };
  unit?: string;
  size?: 'small' | 'large';
};

/** structure.md: üye olmayanlar fiyatı göremez; yeni üyeler yönetici onayından sonra görür. */
export function PriceTag({ access, price, unit, size = 'small' }: PriceTagProps) {
  const c = useColors();
  if (access === 'anon') {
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
  if (access === 'pending') {
    return (
      <View className="min-h-12 flex-row items-center gap-1">
        <MaterialIcons name="hourglass-empty" size={16} color={c['on-surface-variant']} />
        <Text variant="label-medium" className="text-on-surface-variant">
          Fiyatlar üyelik onayından sonra görünür
        </Text>
      </View>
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
