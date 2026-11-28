import { Image } from 'expo-image';
import { Link, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { PriceTag, QuantityStepper } from '@/components/features';
import { Banner, Button, Card, EmptyState, Loading, Screen, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useCart } from '@/hooks/useCart';
import { useIsWide } from '@/hooks/useIsWide';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import { usePrices } from '@/hooks/usePrices';
import { useSession } from '@/hooks/useSession';
import { getProductBySlug } from '@/services/catalog';

export default function ProductScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { isSignedIn, isApproved } = useSession();
  const access = usePriceAccess();
  const { add } = useCart();
  const wide = useIsWide();
  const product = useAsync(() => getProductBySlug(slug), [slug]);
  const { prices } = usePrices(product.data ? [product.data.id] : []);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  if (product.loading) return <Loading />;
  const p = product.data;
  if (!p) return <EmptyState icon="search-off" title="Ürün bulunamadı" />;

  const outOfStock = p.stock <= 0;

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: p.name }} />
      <View className={wide ? 'flex-row gap-6' : 'gap-4'}>
        <Card variant="filled" className={wide ? 'w-1/2' : 'w-full'}>
          <Image source={p.image_url ?? undefined} contentFit="cover" style={{ width: '100%', aspectRatio: 1 }} />
        </Card>
        <View className={wide ? 'flex-1 gap-3' : 'gap-3'}>
          {p.category ? (
            <Link href={`/category/${p.category.slug}`} className="min-h-12 justify-center">
              <Text variant="label-large" className="text-primary">
                {p.category.name}
              </Text>
            </Link>
          ) : null}
          <Text variant="headline-small">{p.name}</Text>
          <Text variant="body-small" className="text-on-surface-variant">
            Stok kodu: {p.sku} · Birim: {p.unit} · Stok: {outOfStock ? 'Tükendi' : p.stock}
          </Text>
          <PriceTag access={access} price={prices[p.id]} unit={p.unit} size="large" />
          <Text variant="body-large" className="text-on-surface-variant">
            {p.description}
          </Text>

          {isSignedIn && !isApproved ? (
            <Banner message="Üyeliğiniz yönetici onayı bekliyor. Onaylandığında sipariş verebilirsiniz." />
          ) : isSignedIn ? (
            <View className="gap-3 pt-2">
              <QuantityStepper value={quantity} onChange={setQuantity} max={Math.max(1, p.stock)} />
              <Button
                title={outOfStock ? 'Stokta yok' : 'Sepete ekle'}
                icon="add-shopping-cart"
                disabled={outOfStock}
                onPress={() => {
                  add({ productId: p.id, slug: p.slug, name: p.name, imageUrl: p.image_url, unit: p.unit }, quantity);
                  setAdded(true);
                }}
              />
              {added ? (
                <View className="gap-2">
                  <Banner tone="success" message="Ürün sepete eklendi." />
                  <Button title="Sepete git" variant="outlined" onPress={() => router.push('/cart')} />
                </View>
              ) : null}
            </View>
          ) : (
            <View className="gap-3 pt-2">
              <Banner message="Sipariş vermek için üye olmanız gerekiyor." />
              <Button title="Giriş yap" onPress={() => router.push('/auth/login')} />
              <Button title="Kayıt ol" variant="outlined" onPress={() => router.push('/auth/register')} />
            </View>
          )}
        </View>
      </View>
    </Screen>
  );
}
