import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { View } from 'react-native';

import { LOW_STOCK } from '@/components/features';
import { Banner, Button, Chip, ChipRow, Loading, Pill, PressableCard, SearchField, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useCatalogVersion } from '@/hooks/useDataVersion';
import { useColors } from '@/hooks/useColors';
import { usePrices } from '@/hooks/usePrices';
import { useProductList } from '@/hooks/useProductList';
import { listCategories } from '@/services/catalog';
import { formatPrice } from '@/services/format';

/** Yönetim > Ürünler: küçük görselli satır listesi (kategoriler gibi), arama, kategori filtresi ve yeni ürün. */
export function AdminProducts() {
  const c = useColors();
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

      <View className="gap-3">
        {list.products.map((p) => {
          const price = prices[p.id];
          return (
            <PressableCard
              key={p.id}
              variant="outlined"
              accessibilityRole="link"
              accessibilityLabel={`${p.name} düzenle`}
              onPress={() => router.push(`/admin/products/${p.id}`)}
              className="flex-row flex-wrap items-center gap-4 p-4"
            >
              <View className="h-14 w-14 overflow-hidden rounded-2xl bg-surface-container-low">
                {p.image_url ? (
                  <Image
                    source={p.image_url}
                    contentFit="cover"
                    style={{ width: '100%', height: '100%', opacity: p.is_active ? 1 : 0.45 }}
                  />
                ) : null}
              </View>
              <View className="min-w-48 flex-1 gap-1">
                <Text variant="title-medium" numberOfLines={1}>
                  {p.name}
                </Text>
                <Text variant="body-small" className="text-on-surface-variant">
                  {p.sku} · {p.category?.name ?? '—'}
                </Text>
              </View>
              <View className="flex-row flex-wrap items-center gap-2">
                {!p.is_active ? <Pill label="Gizli" tone="dark" icon="visibility-off" /> : null}
                {p.stock <= 0 ? (
                  <Pill label="Stok yok" tone="danger" />
                ) : p.stock < LOW_STOCK ? (
                  <Pill label={`Stok ${p.stock}`} tone="warning" />
                ) : null}
              </View>
              <View className="min-w-32 items-end gap-0.5">
                <Text variant="title-small">{price ? formatPrice(price.price, price.currency) : 'Fiyat yok'}</Text>
                <Text variant="body-small" className="text-on-surface-variant">
                  {p.stock} {p.unit}
                </Text>
              </View>
              <MaterialIcons name="chevron-right" size={24} color={c['on-surface-variant']} />
            </PressableCard>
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
