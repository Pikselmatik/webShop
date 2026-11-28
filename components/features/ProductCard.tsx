import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';

import { PressableCard, Text } from '@/components/ui';
import type { ProductWithCategory } from '@/services/catalog';

import { PriceTag, type PriceAccess } from './PriceTag';

export type ProductCardProps = {
  product: ProductWithCategory;
  access: PriceAccess;
  price?: { price: number; currency: string };
};

export function ProductCard({ product, access, price }: ProductCardProps) {
  return (
    <PressableCard
      accessibilityRole="link"
      accessibilityLabel={product.name}
      onPress={() => router.push(`/product/${product.slug}`)}
      className="flex-1"
    >
      <Image
        source={product.image_url ?? undefined}
        contentFit="cover"
        transition={150}
        accessibilityIgnoresInvertColors
        style={{ width: '100%', aspectRatio: 1 }}
      />
      <View className="gap-1 p-3">
        {product.category ? (
          <Text variant="label-small" className="text-on-surface-variant">
            {product.category.name}
          </Text>
        ) : null}
        <Text variant="title-small" numberOfLines={2} className="min-h-10">
          {product.name}
        </Text>
        <PriceTag access={access} price={price} unit={product.unit} />
      </View>
    </PressableCard>
  );
}
