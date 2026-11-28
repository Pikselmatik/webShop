import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { LOW_STOCK, PriceTag, QuantityStepper } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Banner, Button, Card, EmptyState, Loading, Pill, Screen, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useCart } from '@/hooks/useCart';
import { useIsWide } from '@/hooks/useIsWide';
import { useSession } from '@/hooks/useSession';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import { usePrices } from '@/hooks/usePrices';
import { getProductBySlug } from '@/services/catalog';

export default function ProductScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const access = usePriceAccess();
  const { items, add } = useCart();
  const { isAdmin } = useSession();
  const wide = useIsWide();
  const product = useAsync(() => getProductBySlug(slug), [slug]);
  const { prices } = usePrices(product.data ? [product.data.id] : []);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  if (product.loading) return <Loading />;
  const p = product.data;
  if (!p) return <EmptyState icon="search-off" title="Ürün bulunamadı" />;

  const outOfStock = p.stock <= 0;
  const lowStock = !outOfStock && p.stock < LOW_STOCK;
  const category = p.category;
  const inCartQty = items.find((i) => i.productId === p.id)?.quantity ?? 0;

  return (
    <Screen>
      <Stack.Screen options={{ title: p.name }} />
      <PageHeader back title="Ürün detayı" subtitle={[category?.name, p.sku].filter(Boolean).join(' · ')} />
      <View className={wide ? 'flex-row items-start gap-10' : 'gap-6'}>
        <View className={wide ? 'flex-1' : 'w-full'}>
          <View className="overflow-hidden rounded-[32px] bg-surface-container-low">
            <Image
              source={p.image_url ?? undefined}
              contentFit="cover"
              accessibilityIgnoresInvertColors
              style={{ width: '100%', aspectRatio: 1 }}
            />
            <View className="absolute left-4 top-4 flex-row gap-2">
              {outOfStock ? <Pill label="Tükendi" tone="dark" /> : lowStock ? <Pill label="Son ürünler" tone="surface" /> : null}
            </View>
          </View>
        </View>

        <View className={wide ? 'flex-1 gap-5 pt-2' : 'gap-5'}>
          {category ? (
            <Pressable accessibilityRole="link" onPress={() => router.push(`/category/${category.slug}`)} className="self-start">
              <Pill label={category.name} tone="primary" icon="grid-view" />
            </Pressable>
          ) : null}
          <Text variant={wide ? 'display-small' : 'headline-medium'} accessibilityRole="header" className="tracking-tight">
            {p.name}
          </Text>

          <View className="flex-row flex-wrap gap-2">
            <Pill label={`Birim: ${p.unit}`} icon="straighten" />
            <Pill label={`Kod: ${p.sku}`} icon="qr-code-2" />
            <Pill
              label={outOfStock ? 'Stokta yok' : `Stok: ${p.stock}`}
              tone={outOfStock ? 'danger' : lowStock ? 'warning' : 'success'}
              icon={outOfStock ? 'block' : 'inventory-2'}
            />
          </View>

          <Card variant="filled" className="gap-4 p-6">
            <PriceTag access={access} price={prices[p.id]} unit={p.unit} size="large" />
            {inCartQty > 0 ? (
              <Pill label={`Sepetinizde ${inCartQty} ${p.unit}`} tone="primary" icon="shopping-bag" />
            ) : null}
            {isAdmin ? (
              <Text variant="body-medium" className="text-on-surface-variant">
                Yönetici hesabıyla sipariş verilemez. Ürünü düzenlemek için {'Yönetim > Ürünler'} sekmesini kullanın.
              </Text>
            ) : access === 'approved' ? (
              <View className="gap-3">
                <View className="flex-row flex-wrap items-center gap-3">
                  <QuantityStepper value={quantity} onChange={setQuantity} max={Math.max(1, p.stock)} />
                  <Button
                    title={outOfStock ? 'Stokta yok' : 'Sepete ekle'}
                    icon="add-shopping-cart"
                    size="lg"
                    disabled={outOfStock}
                    className="min-w-48 flex-1"
                    onPress={() => {
                      add({ productId: p.id, slug: p.slug, name: p.name, imageUrl: p.image_url, unit: p.unit }, quantity);
                      setAdded(true);
                    }}
                  />
                </View>
                {added ? (
                  <Banner
                    tone="success"
                    message="Ürün sepete eklendi."
                    action={<Button title="Sepete git" variant="dark" onPress={() => router.navigate('/cart')} />}
                  />
                ) : null}
              </View>
            ) : access === 'pending' ? (
              <Text variant="body-medium" className="text-on-surface-variant">
                Üyeliğiniz onaylandığında bu ürünü sipariş edebilirsiniz.
              </Text>
            ) : (
              <View className="flex-row flex-wrap gap-3">
                <Button title="Giriş yap" variant="dark" className="flex-1" onPress={() => router.push('/auth/login')} />
                <Button title="Üye ol" variant="outlined" className="flex-1" onPress={() => router.push('/auth/register')} />
              </View>
            )}
          </Card>

          {p.description ? (
            <View className="gap-2">
              <Text variant="title-medium">Ürün açıklaması</Text>
              <Text variant="body-large" className="text-on-surface-variant">
                {p.description}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}
