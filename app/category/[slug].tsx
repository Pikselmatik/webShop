import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { ProductGrid } from '@/components/features';
import { Banner, EmptyState, Loading, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { usePrices } from '@/hooks/usePrices';
import { useProductList } from '@/hooks/useProductList';
import { useSession } from '@/hooks/useSession';
import { getCategoryBySlug } from '@/services/catalog';

export default function CategoryScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { isSignedIn } = useSession();
  const category = useAsync(() => getCategoryBySlug(slug), [slug]);

  if (category.loading) return <Loading />;
  if (!category.data) return <EmptyState icon="category" title="Kategori bulunamadı" />;
  return <CategoryProducts categoryId={category.data.id} name={category.data.name} description={category.data.description} isSignedIn={isSignedIn} />;
}

function CategoryProducts({
  categoryId,
  name,
  description,
  isSignedIn,
}: {
  categoryId: string;
  name: string;
  description: string;
  isSignedIn: boolean;
}) {
  const list = useProductList({ categoryId });
  const ids = useMemo(() => list.products.map((p) => p.id), [list.products]);
  const { prices } = usePrices(ids);
  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: name }} />
      <ProductGrid
        products={list.products}
        prices={prices}
        isSignedIn={isSignedIn}
        loading={list.loading}
        hasMore={list.hasMore}
        onLoadMore={list.loadMore}
        header={
          <View className="gap-2 pt-4">
            <Text variant="headline-small">{name}</Text>
            <Text variant="body-medium" className="text-on-surface-variant">
              {description}
            </Text>
            {list.error ? <Banner tone="error" message={list.error.message} /> : null}
          </View>
        }
      />
    </View>
  );
}
