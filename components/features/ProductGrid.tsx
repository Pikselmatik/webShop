import { useMemo, type ReactElement } from 'react';
import { FlatList, View } from 'react-native';

import { Button, cn, EmptyState, Loading } from '@/components/ui';
import { cartQuantities } from '@/hooks/cartReducer';
import { useCart } from '@/hooks/useCart';
import { useAppLayout } from '@/hooks/useIsWide';
import { useSession } from '@/hooks/useSession';
import type { PriceMap, ProductWithCategory } from '@/services/catalog';

import type { PriceAccess } from './PriceTag';
import { ProductCard } from './ProductCard';

/** İçerik alanının genişliğine (menü hariç) göre sütun sayısı. */
export function columnsForWidth(width: number): number {
  if (width >= 1000) return 4;
  if (width >= 680) return 3;
  return 2;
}

export type ProductGridProps = {
  products: ProductWithCategory[];
  prices: PriceMap;
  access: PriceAccess;
  loading: boolean;
  hasMore: boolean;
  onLoadMore: () => void;
  header?: ReactElement;
};

export function ProductGrid({ products, prices, access, loading, hasMore, onLoadMore, header }: ProductGridProps) {
  const { wide, contentWidth } = useAppLayout();
  const { items, add, setQuantity } = useCart();
  // Yöneticiler sipariş vermez: karttan sepete ekleme gösterilmez.
  const { isAdmin } = useSession();
  const inCart = useMemo(() => cartQuantities(items), [items]);
  const columns = columnsForWidth(Math.min(contentWidth, 1152));
  return (
    <FlatList
      key={columns}
      data={products}
      keyExtractor={(p) => p.id}
      numColumns={columns}
      extraData={inCart}
      ListHeaderComponent={header}
      contentContainerClassName={cn('mx-auto w-full max-w-6xl pb-24', wide ? 'gap-8 px-8 pt-6' : 'gap-6 px-4 pt-3')}
      columnWrapperClassName={wide ? 'gap-6' : 'gap-3'}
      renderItem={({ item }) => (
        <View style={{ flex: 1 / columns }}>
          <ProductCard
            product={item}
            access={access}
            price={prices[item.id]}
            onAdd={
              isAdmin
                ? undefined
                : () => add({ productId: item.id, slug: item.slug, name: item.name, imageUrl: item.image_url, unit: item.unit }, 1)
            }
            cartQuantity={inCart[item.id] ?? 0}
            onSetQuantity={(q) => setQuantity(item.id, q)}
          />
        </View>
      )}
      ListEmptyComponent={
        loading ? undefined : (
          <EmptyState icon="search-off" title="Ürün bulunamadı" message="Aramanızı veya seçili kategoriyi değiştirmeyi deneyin." />
        )
      }
      ListFooterComponent={
        loading ? (
          <Loading />
        ) : hasMore ? (
          <View className="items-center py-4">
            <Button title="Daha fazla göster" variant="tonal" icon="expand-more" onPress={onLoadMore} />
          </View>
        ) : undefined
      }
    />
  );
}
