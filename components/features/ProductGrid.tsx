import type { ReactElement } from 'react';
import { FlatList, useWindowDimensions, View } from 'react-native';

import { Button, EmptyState, Loading } from '@/components/ui';
import type { PriceMap, ProductWithCategory } from '@/services/catalog';

import { ProductCard } from './ProductCard';

export function columnsForWidth(width: number): number {
  if (width >= 1024) return 4;
  if (width >= 720) return 3;
  return 2;
}

export type ProductGridProps = {
  products: ProductWithCategory[];
  prices: PriceMap;
  isSignedIn: boolean;
  loading: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  header?: ReactElement;
};

export function ProductGrid({ products, prices, isSignedIn, loading, hasMore, onLoadMore, header }: ProductGridProps) {
  const { width } = useWindowDimensions();
  const columns = columnsForWidth(Math.min(width, 1024));
  return (
    <FlatList
      key={columns}
      data={products}
      keyExtractor={(p) => p.id}
      numColumns={columns}
      ListHeaderComponent={header}
      contentContainerClassName="w-full max-w-5xl mx-auto px-4 pb-24 gap-3"
      columnWrapperClassName="gap-3"
      renderItem={({ item }) => (
        <View style={{ flex: 1 / columns }}>
          <ProductCard product={item} isSignedIn={isSignedIn} price={prices[item.id]} />
        </View>
      )}
      ListEmptyComponent={loading ? undefined : <EmptyState icon="search-off" title="Ürün bulunamadı" />}
      ListFooterComponent={
        loading ? (
          <Loading />
        ) : hasMore ? (
          <View className="items-center py-4">
            <Button title="Daha fazla göster" variant="tonal" onPress={onLoadMore} />
          </View>
        ) : undefined
      }
    />
  );
}
