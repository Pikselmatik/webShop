import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { LOW_STOCK } from '@/components/features';
import { Banner, Button, Chip, ChipRow, Loading, Pill, SearchField, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useCatalogVersion } from '@/hooks/useDataVersion';
import { useAppLayout } from '@/hooks/useIsWide';
import { usePrices } from '@/hooks/usePrices';
import { useProductList } from '@/hooks/useProductList';
import { listCategories } from '@/services/catalog';
import { formatPrice } from '@/services/format';

export function adminColumns(contentWidth: number): number {
  if (contentWidth >= 1100) return 5;
  if (contentWidth >= 820) return 4;
  if (contentWidth >= 560) return 3;
  return 2;
}

/** Yönetim > Ürünler: fotoğraflı ürün ızgarası, arama, kategori filtresi ve yeni ürün. */
export function AdminProducts() {
  const { contentWidth, wide } = useAppLayout();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const version = useCatalogVersion();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const categories = useAsync(listCategories, [version]);
  const list = useProductList({ search: debounced, categoryId: categoryId ?? undefined, version });
  const ids = useMemo(() => list.products.map((p) => p.id), [list.products]);
  const { prices } = usePrices(ids);

  const cols = adminColumns(Math.min(contentWidth, 1152) - (wide ? 64 : 32));
  const gap = 16;
  const inner = Math.min(contentWidth, 1152) - (wide ? 64 : 32);
  const tileWidth = Math.floor((inner - gap * (cols - 1)) / cols);

  return (
    <View className="gap-4">
      <View className="flex-row flex-wrap items-center gap-3">
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="Ürün adı veya stok kodu"
          accessibilityLabel="Ürün ara"
          className="min-w-64 flex-1"
        />
        <Button title="Yeni ürün" icon="add" onPress={() => router.push('/admin/products/new')} />
      </View>
      <ChipRow>
        <Chip label="Tüm kategoriler" selected={!categoryId} onPress={() => setCategoryId(null)} />
        {(categories.data ?? []).map((c) => (
          <Chip key={c.id} label={c.name} selected={categoryId === c.id} onPress={() => setCategoryId(c.id)} />
        ))}
      </ChipRow>
      {list.error ? <Banner tone="error" message={list.error.message} /> : null}
      <Text variant="label-medium" className="text-on-surface-variant">
        {list.total} ürün
      </Text>

      <View className="flex-row flex-wrap" style={{ gap }}>
        {list.products.map((p) => {
          const price = prices[p.id];
          return (
            <Pressable
              key={p.id}
              accessibilityRole="link"
              accessibilityLabel={`${p.name} düzenle`}
              onPress={() => router.push(`/admin/products/${p.id}`)}
              style={{ width: tileWidth }}
              className="gap-2 active:opacity-90"
            >
              <View className="overflow-hidden rounded-3xl bg-surface-container-low">
                <Image
                  source={p.image_url ?? undefined}
                  contentFit="cover"
                  style={{ width: '100%', aspectRatio: 1, opacity: p.is_active ? 1 : 0.45 }}
                />
                <View className="absolute left-2 top-2 flex-row flex-wrap gap-1">
                  {!p.is_active ? <Pill label="Gizli" tone="dark" icon="visibility-off" /> : null}
                  {p.stock <= 0 ? (
                    <Pill label="Stok yok" tone="danger" />
                  ) : p.stock < LOW_STOCK ? (
                    <Pill label={`Stok ${p.stock}`} tone="warning" />
                  ) : null}
                </View>
              </View>
              <View className="gap-0.5 px-1">
                <Text variant="label-small" className="text-on-surface-variant">
                  {p.sku} · {p.category?.name}
                </Text>
                <Text variant="title-small" numberOfLines={2} className="min-h-10">
                  {p.name}
                </Text>
                <View className="flex-row items-center justify-between gap-2">
                  <Text variant="title-small">{price ? formatPrice(price.price, price.currency) : 'Fiyat yok'}</Text>
                  <Text variant="body-small" className="text-on-surface-variant">
                    {p.stock} {p.unit}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
      {list.loading ? <Loading /> : null}
      {list.hasMore && !list.loading ? (
        <Button title="Daha fazla göster" variant="tonal" icon="expand-more" className="self-center" onPress={list.loadMore} />
      ) : null}
    </View>
  );
}
