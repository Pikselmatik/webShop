import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { PageHeader } from '@/components/layout';
import { Banner, Button, Card, Chip, EmptyState, Loading, Pill, Screen, Text, TextField } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useColors } from '@/hooks/useColors';
import { bumpCatalogVersion } from '@/hooks/useDataVersion';
import { useIsWide } from '@/hooks/useIsWide';
import { useSession } from '@/hooks/useSession';
import {
  getProductForEdit,
  productFormSchema,
  saveProduct,
  slugify,
  UNIT_OPTIONS,
  uploadProductImage,
  type EditableProduct,
  type ProductFormInput,
} from '@/services/adminProducts';
import { listCategories } from '@/services/catalog';
import { fieldErrors } from '@/services/validation';

/** Yönetim: ürün ekleme (`/admin/products/new`) ve düzenleme (`/admin/products/<id>`). */
export default function AdminProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAdmin, loading, profile } = useSession();
  const isNew = id === 'new';
  const product = useAsync(() => (isNew ? Promise.resolve(null) : getProductForEdit(id)), [id]);

  if ((loading && !profile) || product.loading) return <Loading />;
  if (!isAdmin) return <Redirect href="/" />;
  if (!isNew && !product.data) return <EmptyState icon="search-off" title="Ürün bulunamadı" />;
  return <ProductForm key={id} productId={isNew ? null : id} initial={product.data ?? null} />;
}

function toInput(p: EditableProduct | null): ProductFormInput {
  return {
    name: p?.name ?? '',
    sku: p?.sku ?? '',
    category_id: p?.category_id ?? '',
    unit: p?.unit ?? 'adet',
    description: p?.description ?? '',
    price: p?.price ?? '',
    stock: p?.stock ?? 0,
    is_active: p?.is_active ?? true,
    image_url: p?.image_url ?? '',
  };
}

function ProductForm({ productId, initial }: { productId: string | null; initial: EditableProduct | null }) {
  const c = useColors();
  const wide = useIsWide();
  const categories = useAsync(listCategories, []);
  const [values, setValues] = useState<ProductFormInput>(() => toInput(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = <K extends keyof ProductFormInput>(key: K, v: ProductFormInput[K]) => {
    setSaved(false);
    setValues((prev) => ({ ...prev, [key]: v }));
  };
  const text = (key: 'name' | 'sku' | 'description' | 'image_url') => (t: string) => set(key, t);
  const str = (v: unknown) => (v === undefined || v === null ? '' : String(v));

  const pickImage = async () => {
    setFormError(null);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [1, 1] });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    setUploading(true);
    try {
      const url = await uploadProductImage(asset.uri, asset.mimeType);
      set('image_url', url);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Görsel yüklenemedi');
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    setFormError(null);
    const parsed = productFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      setFormError('Eksik veya hatalı alanları düzeltin.');
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const id = await saveProduct(productId, parsed.data);
      bumpCatalogVersion();
      setSaved(true);
      if (!productId) router.replace(`/admin/products/${id}`);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Kaydedilemedi');
    } finally {
      setSaving(false);
    }
  };

  const slug = values.name && values.sku ? slugify(String(values.name), String(values.sku)) : '';
  const image = str(values.image_url);

  const media = (
    <Card variant="outlined" className="gap-4 p-5">
      <View className="overflow-hidden rounded-[28px] bg-surface-container-low">
        {image ? (
          <Image source={image} contentFit="cover" style={{ width: '100%', aspectRatio: 1 }} />
        ) : (
          <View className="aspect-square items-center justify-center gap-2">
            <Text variant="title-medium" className="text-on-surface-variant">
              Görsel yok
            </Text>
          </View>
        )}
      </View>
      <View className="flex-row flex-wrap gap-2">
        <Button title={image ? 'Fotoğrafı değiştir' : 'Fotoğraf yükle'} icon="photo-camera" variant="dark" loading={uploading} onPress={() => void pickImage()} />
        {image ? <Button title="Kaldır" variant="outlined" onPress={() => set('image_url', '')} /> : null}
      </View>
      <TextField
        label="veya görsel adresi (URL)"
        value={image}
        onChangeText={text('image_url')}
        autoCapitalize="none"
        keyboardType="url"
        placeholder="https://"
        error={errors.image_url}
        helper="JPG, PNG veya WebP · en fazla 5 MB"
      />
    </Card>
  );

  const form = (
    <View className="gap-5">
      <Card variant="outlined" className="gap-4 p-6">
        <Text variant="title-large">Ürün bilgileri</Text>
        <TextField label="Ürün adı" required value={str(values.name)} onChangeText={text('name')} error={errors.name} />
        <View className="flex-row flex-wrap gap-4">
          <TextField
            label="Stok kodu (SKU)"
            required
            value={str(values.sku)}
            onChangeText={text('sku')}
            autoCapitalize="characters"
            error={errors.sku}
            className="min-w-48 flex-1"
          />
          <View className="min-w-48 flex-1 gap-1.5">
            <Text variant="label-medium" className="text-on-surface-variant">
              Ürün adresi
            </Text>
            <View className="min-h-14 justify-center rounded-2xl bg-surface-container-low px-4">
              <Text variant="body-medium" className="text-on-surface-variant" numberOfLines={1}>
                {slug ? `/product/${slug}` : 'Ad ve stok kodundan oluşur'}
              </Text>
            </View>
          </View>
        </View>
        <View className="gap-2">
          <Text variant="label-medium" className={errors.category_id ? 'text-error' : 'text-on-surface-variant'}>
            Kategori *
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {(categories.data ?? []).map((cat) => (
              <Chip key={cat.id} label={cat.name} selected={values.category_id === cat.id} onPress={() => set('category_id', cat.id)} />
            ))}
          </View>
          {errors.category_id ? (
            <Text variant="body-small" className="text-error">
              {errors.category_id}
            </Text>
          ) : null}
        </View>
        <TextField
          label="Açıklama"
          multiline
          value={str(values.description)}
          onChangeText={text('description')}
          error={errors.description}
          style={{ minHeight: 120 }}
        />
      </Card>

      <Card variant="outlined" className="gap-4 p-6">
        <Text variant="title-large">Fiyat ve stok</Text>
        <View className="flex-row flex-wrap gap-4">
          <TextField
            label="Fiyat (TRY)"
            required
            value={str(values.price)}
            onChangeText={(t) => set('price', t.replace(',', '.'))}
            keyboardType="decimal-pad"
            error={errors.price}
            className="min-w-40 flex-1"
          />
          <TextField
            label="Stok"
            required
            value={str(values.stock)}
            onChangeText={(t) => set('stock', t)}
            keyboardType="number-pad"
            error={errors.stock}
            className="min-w-40 flex-1"
          />
        </View>
        <View className="gap-2">
          <Text variant="label-medium" className="text-on-surface-variant">
            Satış birimi *
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {UNIT_OPTIONS.map((u) => (
              <Chip key={u} label={u} selected={values.unit === u} onPress={() => set('unit', u)} />
            ))}
          </View>
        </View>
        <View className="min-h-12 flex-row items-center justify-between gap-3 rounded-2xl bg-surface-container-low px-4 py-2">
          <View className="flex-1">
            <Text variant="title-small">Mağazada yayında</Text>
            <Text variant="body-small" className="text-on-surface-variant">
              Kapalıysa müşteriler ürünü göremez.
            </Text>
          </View>
          <Switch
            value={!!values.is_active}
            onValueChange={(v) => set('is_active', v)}
            accessibilityLabel="Mağazada yayında"
            trackColor={{ true: c.primary, false: c['surface-container-highest'] }}
          />
        </View>
      </Card>

      {formError ? <Banner tone="error" message={formError} /> : null}
      {saved ? <Banner tone="success" message="Ürün kaydedildi." /> : null}
      <View className="flex-row flex-wrap gap-3">
        <Button title={productId ? 'Değişiklikleri kaydet' : 'Ürünü oluştur'} icon="check" size="lg" loading={saving} onPress={() => void submit()} />
        {productId && initial ? (
          <Button title="Mağazada gör" variant="outlined" size="lg" onPress={() => router.push(`/product/${initial.slug}`)} />
        ) : null}
      </View>
    </View>
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: productId ? 'Ürünü düzenle' : 'Yeni ürün' }} />
      <PageHeader
        back
        title={productId ? 'Ürünü düzenle' : 'Yeni ürün'}
        subtitle={initial ? `${initial.sku} · ${initial.category?.name ?? ''}` : 'Mağazaya yeni ürün ekleyin'}
        eyebrow={initial && !initial.is_active ? <Pill label="Gizli" tone="dark" className="mb-1" /> : undefined}
      />
      {wide ? (
        <View className="flex-row items-start gap-8">
          <View className="flex-[0.8]">{media}</View>
          <View className="flex-[1.2]">{form}</View>
        </View>
      ) : (
        <View className="gap-5">
          {media}
          {form}
        </View>
      )}
    </Screen>
  );
}
