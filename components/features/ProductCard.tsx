import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { IconButton, Pill, Text } from '@/components/ui';
import type { ProductWithCategory } from '@/services/catalog';

import { PriceTag, type PriceAccess } from './PriceTag';
import { QuantityStepper } from './QuantityStepper';

export const LOW_STOCK = 20;

export type ProductCardProps = {
  product: ProductWithCategory;
  access: PriceAccess;
  price?: { price: number; currency: string };
  /** Verilirse onaylı müşteriye karttan hızlı "sepete ekle" butonu gösterilir. */
  onAdd?: () => void;
  /** Bu üründen sepette kaç adet var (0 / yok: sepette değil) */
  cartQuantity?: number;
  /** Sepetteki adedi değiştir; 0 ürünü sepetten çıkarır */
  onSetQuantity?: (quantity: number) => void;
};

/**
 * Ürün kartı: yumuşak gri zemin üzerinde büyük görsel, altında ad, fiyat ve
 * yuvarlak "sepete ekle" butonu.
 */
export function ProductCard({ product, access, price, onAdd, cartQuantity = 0, onSetQuantity }: ProductCardProps) {
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!added) return undefined;
    const t = setTimeout(() => setAdded(false), 1500);
    return () => clearTimeout(t);
  }, [added]);

  const outOfStock = product.stock <= 0;
  const lowStock = !outOfStock && product.stock < LOW_STOCK;
  const canAdd = access === 'approved' && !!price && !outOfStock && !!onAdd;
  const inCart = cartQuantity > 0;

  return (
    <View className="flex-1">
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={product.name}
        onPress={() => router.push(`/product/${product.slug}`)}
        className="flex-1 active:opacity-90"
      >
        <View className="overflow-hidden rounded-3xl bg-surface-container-low">
          <Image
            source={product.image_url ?? undefined}
            contentFit="cover"
            transition={150}
            accessibilityIgnoresInvertColors
            style={{ width: '100%', aspectRatio: 1 }}
          />
          {outOfStock || lowStock ? (
            <View className="absolute left-3 top-3">
              <Pill label={outOfStock ? 'Tükendi' : 'Son ürünler'} tone={outOfStock ? 'dark' : 'surface'} />
            </View>
          ) : null}
          {inCart ? (
            <View className="absolute bottom-3 left-3">
              <Pill label={`Sepette ${cartQuantity}`} tone="primary" icon="shopping-bag" />
            </View>
          ) : null}
        </View>
        <View className="gap-1 px-1 pt-3">
          {product.category ? (
            <Text variant="label-medium" className="text-on-surface-variant">
              {product.category.name}
            </Text>
          ) : null}
          <Text variant="title-small" numberOfLines={2} className="min-h-10">
            {product.name}
          </Text>
        </View>
      </Pressable>
      <View className="min-h-12 flex-row items-center gap-2 px-1 pt-1">
        <View className="flex-1">
          <PriceTag access={access} price={price} unit={product.unit} compact />
        </View>
        {canAdd && !(inCart && onSetQuantity) ? (
          <IconButton
            icon={added ? 'check' : 'add'}
            variant={added ? 'dark' : 'filled'}
            accessibilityLabel={`${product.name} sepete ekle`}
            onPress={() => {
              onAdd();
              setAdded(true);
            }}
          />
        ) : null}
      </View>
      {inCart && onSetQuantity ? (
        <View className="px-1 pt-2">
          <QuantityStepper
            value={cartQuantity}
            min={0}
            max={Math.max(cartQuantity, product.stock)}
            onChange={onSetQuantity}
            className="w-full justify-between"
          />
        </View>
      ) : null}
    </View>
  );
}
