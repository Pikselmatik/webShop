import { router } from 'expo-router';
import { Pressable, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { cn, Text } from '@/components/ui';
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
  /** Ürün kartları için kısa metinler */
  compact?: boolean;
};

/** structure.md: üye olmayanlar fiyatı göremez; yeni üyeler yönetici onayından sonra görür. */
export function PriceTag({ access, price, unit, size = 'small', compact }: PriceTagProps) {
  const c = useColors();
  if (access === 'anon') {
    return (
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push('/auth/login')}
        className={cn(
          'min-h-10 flex-row items-center gap-1.5 self-start rounded-full bg-primary-container px-3 active:opacity-85',
          size === 'large' && 'min-h-12 px-4',
        )}
      >
        <MaterialIcons name="lock-outline" size={16} color={c['on-primary-container']} />
        <Text variant="label-medium" className="text-on-primary-container">
          {compact ? 'Fiyat için giriş yapın' : 'Fiyatı görmek için giriş yapın'}
        </Text>
      </Pressable>
    );
  }
  if (access === 'pending') {
    return (
      <View className="min-h-10 flex-row items-center gap-1.5 self-start rounded-full bg-promo-butter px-3">
        <MaterialIcons name="schedule" size={16} color={c['on-promo']} />
        <Text variant="label-medium" className="text-on-promo">
          {compact ? 'Onay bekleniyor' : 'Fiyatlar üyelik onayından sonra görünür'}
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
    <Text variant={size === 'large' ? 'display-small' : 'title-large'} className="tracking-tight">
      {formatPrice(price.price, price.currency)}
      {unit ? (
        <Text variant={size === 'large' ? 'body-large' : 'body-small'} className="text-on-surface-variant">
          {' '}
          / {unit}
        </Text>
      ) : null}
    </Text>
  );
}
