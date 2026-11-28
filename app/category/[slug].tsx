import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProductGrid, SectionTitle } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Banner, cn, EmptyState, Loading } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useIsWide } from '@/hooks/useIsWide';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import { usePrices } from '@/hooks/usePrices';
import { useProductList } from '@/hooks/useProductList';
import { getCategoryBySlug } from '@/services/catalog';

export default function CategoryScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const category = useAsync(() => getCategoryBySlug(slug), [slug]);

  if (category.loading) return <Loading />;
  if (!category.data) return <EmptyState icon="category" title="Kategori bulunamadı" />;
  return <CategoryProducts categoryId={category.data.id} name={category.data.name} description={category.data.description} />;
}

function CategoryProducts({
  categoryId,
  name,
  description,
}: {
  categoryId: string;
  name: string;
  description: string;
}) {
  const wide = useIsWide();
  const access = usePriceAccess();
  const list = useProductList({ categoryId });
  const ids = useMemo(() => list.products.map((p) => p.id), [list.products]);
  const { prices } = usePrices(ids);
  return (
    <SafeAreaView edges={wide ? [] : ['top']} className={cn('flex-1', wide ? 'bg-transparent' : 'bg-surface')}>
      <Stack.Screen options={{ title: name }} />
      <ProductGrid
        products={list.products}
        prices={prices}
        access={access}
        loading={list.loading}
        hasMore={list.hasMore}
        onLoadMore={list.loadMore}
        header={
          <View className="gap-4">
            <PageHeader back title={name} subtitle={description} className="mb-2" />
            {list.error ? <Banner tone="error" message={list.error.message} /> : null}
            <SectionTitle title="Ürünler" meta={list.total > 0 ? `${list.total} ürün` : undefined} />
          </View>
        }
      />
    </SafeAreaView>
  );
}
