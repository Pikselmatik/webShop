import { useMemo, useState } from 'react';
import { Switch, View } from 'react-native';

import { Banner, Button, Card, Loading, Pill, SearchField, Text, TextField } from '@/components/ui';
import { useColors } from '@/hooks/useColors';
import { usePrices } from '@/hooks/usePrices';
import { useProductList } from '@/hooks/useProductList';
import { updateProduct, updateProductPrice } from '@/services/admin';
import type { ProductWithCategory } from '@/services/catalog';

/** Yönetim > Ürünler: fiyat, stok ve yayın durumu düzenleme. */
export function AdminProducts() {
  const [search, setSearch] = useState('');
  const list = useProductList({ search });
  const ids = useMemo(() => list.products.map((p) => p.id), [list.products]);
  const { prices } = usePrices(ids);
  return (
    <View className="gap-3">
      <SearchField value={search} onChangeText={setSearch} placeholder="Ürün ara" accessibilityLabel="Ürün ara" />
      {list.error ? <Banner tone="error" message={list.error.message} /> : null}
      {list.products.map((p) => (
        <AdminProductRow key={`${p.id}-${prices[p.id]?.price ?? ''}`} product={p} price={prices[p.id]?.price} />
      ))}
      {list.loading ? <Loading /> : null}
      {list.hasMore && !list.loading ? <Button title="Daha fazla" variant="tonal" onPress={list.loadMore} /> : null}
    </View>
  );
}

function AdminProductRow({ product, price }: { product: ProductWithCategory; price?: number }) {
  const c = useColors();
  const [priceText, setPriceText] = useState(price !== undefined ? String(price) : '');
  const [stockText, setStockText] = useState(String(product.stock));
  const [active, setActive] = useState(product.is_active);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setMessage(null);
    const nextPrice = Number(priceText.replace(',', '.'));
    const nextStock = Number(stockText);
    if (!Number.isFinite(nextPrice) || nextPrice < 0 || !Number.isInteger(nextStock) || nextStock < 0) {
      setMessage({ tone: 'error', text: 'Fiyat ve stok geçerli sayılar olmalı' });
      return;
    }
    setSaving(true);
    try {
      await updateProduct(product.id, { stock: nextStock, is_active: active });
      await updateProductPrice(product.id, nextPrice);
      setMessage({ tone: 'success', text: 'Kaydedildi' });
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof Error ? e.message : 'Kaydedilemedi' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card variant="outlined" className="gap-3 p-5">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text variant="title-small">{product.name}</Text>
          <Text variant="body-small" className="text-on-surface-variant">
            {product.sku} · {product.category?.name}
          </Text>
          {product.stock < 20 ? (
            <Pill
              className="mt-1"
              tone={product.stock === 0 ? 'danger' : 'warning'}
              icon="inventory-2"
              label={product.stock === 0 ? 'Stok bitti' : `Düşük stok: ${product.stock}`}
            />
          ) : null}
        </View>
        <View className="min-h-12 flex-row items-center gap-2">
          <Text variant="label-medium">{active ? 'Yayında' : 'Gizli'}</Text>
          <Switch
            value={active}
            onValueChange={setActive}
            accessibilityLabel="Yayında"
            trackColor={{ true: c.primary, false: c['surface-container-highest'] }}
          />
        </View>
      </View>
      <View className="flex-row gap-3">
        <TextField label="Fiyat (TRY)" value={priceText} onChangeText={setPriceText} keyboardType="decimal-pad" className="flex-1" />
        <TextField label="Stok" value={stockText} onChangeText={setStockText} keyboardType="number-pad" className="flex-1" />
      </View>
      {message ? <Banner tone={message.tone} message={message.text} /> : null}
      <Button title="Kaydet" variant="tonal" onPress={save} loading={saving} />
    </Card>
  );
}
