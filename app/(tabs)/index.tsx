import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryChips, HeroBento, ProductGrid, SectionTitle } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Banner, SearchField } from '@/components/ui';
import { FEATURES } from '@/constants/features';
import { useAsync } from '@/hooks/useAsync';
import { useCatalogVersion } from '@/hooks/useDataVersion';
import { useIsWide } from '@/hooks/useIsWide';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import { usePrices } from '@/hooks/usePrices';
import { useProductList } from '@/hooks/useProductList';
import { listCategories, listPopularCategories, listProducts } from '@/services/catalog';

export default function StoreScreen() {
  const wide = useIsWide();
  const access = usePriceAccess();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const catalogVersion = useCatalogVersion();
  const categories = useAsync(listCategories, [catalogVersion]);
  const popular = useAsync(
    () => (FEATURES.popularCategories ? listPopularCategories(1) : Promise.resolve([])),
    [catalogVersion],
  );
  const list = useProductList({ categoryId: categoryId ?? undefined, search: debounced });
  const ids = useMemo(() => list.products.map((p) => p.id), [list.products]);
  const { prices } = usePrices(ids);

  // Tanıtım alanı yalnız filtresiz ana görünümde; kolaj için ilk üç ürün ayrı ve küçük bir sorguyla alınır.
  const filtered = !!debounced || !!categoryId;
  const featured = useAsync(() => listProducts({ pageSize: 3 }), []);

  const categoryList = categories.data ?? [];
  const selected = categoryList.find((c) => c.id === categoryId);

  return (
    <SafeAreaView edges={wide ? [] : ['top']} className="flex-1 bg-surface">
      <ProductGrid
        products={list.products}
        prices={prices}
        access={access}
        loading={list.loading}
        hasMore={list.hasMore}
        onLoadMore={list.loadMore}
        header={
          <View className={wide ? 'gap-6' : 'gap-4'}>
            <PageHeader
              title="Keşfet"
              subtitle={categoryList.length ? `${categoryList.length} kategori · toptan tedarik` : undefined}
              className="mb-0"
              right={
                <SearchField
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Ürün adı veya stok kodu"
                  accessibilityLabel="Ürün ara"
                  className={wide ? 'w-72 flex-1' : 'flex-1'}
                />
              }
            />
            {access === 'pending' && !filtered ? null : access === 'pending' ? (
              <Banner tone="warning" message="Üyeliğiniz yönetici onayı bekliyor. Onaylandığında fiyatları görüp sipariş verebilirsiniz." />
            ) : null}
            {list.error ? <Banner tone="error" message={list.error.message} /> : null}
            {!filtered ? (
              <HeroBento
                access={access}
                featured={featured.data?.items ?? []}
                categories={categoryList}
                highlight={popular.data?.[0]}
                productCount={list.total}
              />
            ) : null}
            <CategoryChips categories={categoryList} selectedId={categoryId} onSelect={setCategoryId} />
            <SectionTitle
              title={debounced ? `“${debounced}” için sonuçlar` : (selected?.name ?? 'Tüm ürünler')}
              meta={list.total > 0 ? `${list.total} ürün` : undefined}
            />
          </View>
        }
      />
    </SafeAreaView>
  );
}
