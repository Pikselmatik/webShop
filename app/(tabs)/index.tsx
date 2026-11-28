import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CategoryChips, ProductGrid } from '@/components/features';
import { Banner, Fab, Text, TextField } from '@/components/ui';
import { useCart } from '@/hooks/useCart';
import { useProductList } from '@/hooks/useProductList';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import { usePrices } from '@/hooks/usePrices';
import { useSession } from '@/hooks/useSession';
import { useAsync } from '@/hooks/useAsync';
import { listCategories } from '@/services/catalog';

export default function StoreScreen() {
  const { isSignedIn, isApproved } = useSession();
  const access = usePriceAccess();
  const { count } = useCart();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const categories = useAsync(listCategories, []);
  const list = useProductList({ categoryId: categoryId ?? undefined, search: debounced });
  const ids = useMemo(() => list.products.map((p) => p.id), [list.products]);
  const { prices } = usePrices(ids);

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-background">
      <ProductGrid
        products={list.products}
        prices={prices}
        access={access}
        loading={list.loading}
        hasMore={list.hasMore}
        onLoadMore={list.loadMore}
        header={
          <View className="gap-3 pt-4">
            <Text variant="headline-medium">Mağaza</Text>
            <Text variant="body-medium" className="text-on-surface-variant">
              {list.total > 0 ? `${list.total} ürün` : ' '}
            </Text>
            {!isSignedIn ? (
              <Banner message="Fiyatları görmek ve sipariş vermek için giriş yapın veya kayıt olun." />
            ) : !isApproved ? (
              <Banner message="Üyeliğiniz yönetici onayı bekliyor. Onaylandığında fiyatları görüp sipariş verebilirsiniz." />
            ) : null}
            {list.error ? <Banner tone="error" message={list.error.message} /> : null}
            <TextField
              label="Ara"
              placeholder="Ürün adı veya stok kodu"
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              autoCapitalize="none"
            />
            <CategoryChips categories={categories.data ?? []} selectedId={categoryId} onSelect={setCategoryId} />
          </View>
        }
      />
      {count > 0 ? (
        <Fab icon="shopping-cart" label="Sepete git" badge={count} onPress={() => router.push('/cart')} />
      ) : null}
    </SafeAreaView>
  );
}
