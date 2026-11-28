import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { Banner, Button, Card, cn, Loading, Pill, Text, TextField } from '@/components/ui';
import { FEATURES } from '@/constants/features';
import { useAsync } from '@/hooks/useAsync';
import { bumpCatalogVersion } from '@/hooks/useDataVersion';
import { useColors } from '@/hooks/useColors';
import { getCategoryStats, setCategoryFeatured } from '@/services/admin';
import {
  categoryFormSchema,
  createCategory,
  deleteCategory,
  updateCategory,
  uploadProductImage,
  type CategoryFormInput,
} from '@/services/adminProducts';
import { fieldErrors } from '@/services/validation';
import { listCategories, listPopularCategories } from '@/services/catalog';
import { formatPrice } from '@/services/format';

export const POPULAR_LIMIT = 5;

/**
 * Yönetim > Kategoriler: ekleme, düzenleme, silme (ürünü olan silinmez) ve "popüler" sabitleme. Sabitlenenler sol menüde ve tanıtım alanında önce
 * gelir; kalan yerler son 90 günün satış adedine göre otomatik dolar.
 */
export function AdminCategories() {
  const c = useColors();
  const categories = useAsync(listCategories, []);
  const stats = useAsync(getCategoryStats, []);
  const popular = useAsync(() => listPopularCategories(POPULAR_LIMIT), []);
  const error = categories.error ?? stats.error ?? popular.error;
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const refresh = () => {
    categories.reload();
    popular.reload();
    bumpCatalogVersion();
  };

  const remove = async (id: string) => {
    setActionError(null);
    try {
      await deleteCategory(id);
      setConfirmDelete(null);
      refresh();
    } catch (e) {
      setConfirmDelete(null);
      setActionError(e instanceof Error ? e.message : 'Silinemedi');
    }
  };

  const toggle = async (id: string, featured: boolean) => {
    await setCategoryFeatured(id, featured);
    categories.reload();
    popular.reload();
    // Sol menü ve mağaza popüler listeyi yeniden yüklesin.
    bumpCatalogVersion();
  };

  // En çok satandan aza sırala (satış bilgisi yoksa kategori sırası).
  const rows = [...(categories.data ?? [])].sort(
    (a, b) => (stats.data?.[b.id]?.unitsSold ?? 0) - (stats.data?.[a.id]?.unitsSold ?? 0) || a.sort_order - b.sort_order,
  );
  const popularIds = new Set((popular.data ?? []).map((p) => p.id));

  return (
    <View className="gap-4">
      {adding ? (
        <CategoryEditor
          title="Yeni kategori"
          initial={{ name: '', description: '', image_url: null }}
          onCancel={() => setAdding(false)}
          onSave={async (v) => {
            await createCategory(v);
            setAdding(false);
            refresh();
          }}
        />
      ) : (
        <Button title="Yeni kategori" icon="add" className="self-start" onPress={() => setAdding(true)} />
      )}
      {actionError ? <Banner tone="error" message={actionError} /> : null}
      {FEATURES.popularCategories ? null : (
        <Banner
          tone="warning"
          message="Popüler kategoriler şu an pasif: sol menüde gösterilmiyor. Sabitlemeleriniz kaydedilir; özellik açıldığında kullanılır."
        />
      )}
      <Banner
        message={`Özellik açıkken sol menüde ${POPULAR_LIMIT} popüler kategori gösterilir. Sabitlediğiniz kategoriler önce gelir; kalan yerler son 90 günün satışına göre otomatik dolar.`}
      />
      {error ? <Banner tone="error" message={error.message} /> : null}

      {FEATURES.popularCategories && popular.data ? (
        <Card variant="filled" className="gap-3 p-5">
          <Text variant="title-medium">Şu an sol menüde</Text>
          <View className="flex-row flex-wrap gap-2">
            {popular.data.map((p, i) => (
              <Pill
                key={p.id}
                tone={p.is_featured ? 'dark' : 'surface'}
                icon={p.is_featured ? 'push-pin' : 'trending-up'}
                label={`${i + 1}. ${p.name}`}
              />
            ))}
          </View>
        </Card>
      ) : null}

      {categories.loading ? <Loading /> : null}
      <View className="gap-3">
        {rows.map((cat) => {
          const s = stats.data?.[cat.id];
          if (editing === cat.id) {
            return (
              <CategoryEditor
                key={cat.id}
                title={`${cat.name} kategorisini düzenle`}
                initial={{ name: cat.name, description: cat.description, image_url: cat.image_url }}
                onCancel={() => setEditing(null)}
                onSave={async (v) => {
                  await updateCategory(cat.id, v);
                  setEditing(null);
                  refresh();
                }}
              />
            );
          }
          return (
            <Card key={cat.id} variant="outlined" className="flex-row flex-wrap items-center gap-4 p-4">
              <View className="h-14 w-14 overflow-hidden rounded-2xl bg-surface-container-low">
                {cat.image_url ? (
                  <Image source={cat.image_url} contentFit="cover" style={{ width: '100%', height: '100%' }} />
                ) : null}
              </View>
              <View className="min-w-48 flex-1 gap-1">
                <View className="flex-row flex-wrap items-center gap-2">
                  <Text variant="title-medium">{cat.name}</Text>
                  {FEATURES.popularCategories && popularIds.has(cat.id) ? <Pill label="Menüde" tone="success" /> : null}
                </View>
                <Text variant="body-small" className="text-on-surface-variant">
                  Son 90 gün: {s ? `${s.unitsSold} adet · ${s.orderCount} sipariş · ${formatPrice(s.revenue)}` : '—'}
                </Text>
              </View>
              <View className="min-h-12 flex-row items-center gap-3">
                <Text variant="label-large" className={cn(cat.is_featured ? 'text-on-surface' : 'text-on-surface-variant')}>
                  Popüler
                </Text>
                <Switch
                  value={cat.is_featured}
                  onValueChange={(v) => void toggle(cat.id, v)}
                  accessibilityLabel={`${cat.name} popüler`}
                  trackColor={{ true: c.primary, false: c['surface-container-highest'] }}
                />
              </View>
              <View className="flex-row flex-wrap gap-2">
                <Button title="Düzenle" icon="edit" variant="tonal" onPress={() => setEditing(cat.id)} />
                {confirmDelete === cat.id ? (
                  <>
                    <Button title="Evet, sil" icon="delete" variant="dark" onPress={() => void remove(cat.id)} />
                    <Button title="Vazgeç" variant="text" onPress={() => setConfirmDelete(null)} />
                  </>
                ) : (
                  <Button title="Sil" icon="delete-outline" variant="outlined" onPress={() => setConfirmDelete(cat.id)} />
                )}
              </View>
            </Card>
          );
        })}
      </View>
    </View>
  );
}

function CategoryEditor({
  title,
  initial,
  onSave,
  onCancel,
}: {
  title: string;
  initial: CategoryFormInput;
  onSave: (v: CategoryFormInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const pickImage = async () => {
    setFormError(null);
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [1, 1] });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    setUploading(true);
    try {
      const url = await uploadProductImage(asset.uri, asset.mimeType, 'categories');
      setValues((v) => ({ ...v, image_url: url }));
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Görsel yüklenemedi');
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setFormError(null);
    const parsed = categoryFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await onSave(parsed.data);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Kaydedilemedi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card variant="filled" className="gap-4 p-5">
      <Text variant="title-medium">{title}</Text>
      <View className="flex-row flex-wrap items-center gap-4">
        <View className="h-24 w-24 items-center justify-center overflow-hidden rounded-2xl bg-surface-container-high">
          {values.image_url ? (
            <Image source={values.image_url} contentFit="cover" style={{ width: '100%', height: '100%' }} />
          ) : (
            <Text variant="label-small" className="text-on-surface-variant">
              Görsel yok
            </Text>
          )}
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Button
            title={values.image_url ? 'Görseli değiştir' : 'Görsel seç'}
            icon="add-photo-alternate"
            variant="tonal"
            loading={uploading}
            onPress={() => void pickImage()}
          />
          {values.image_url ? (
            <Button title="Kaldır" variant="text" onPress={() => setValues((v) => ({ ...v, image_url: null }))} />
          ) : null}
        </View>
      </View>
      <TextField
        label="Kategori adı"
        required
        onFilled
        value={values.name}
        onChangeText={(t) => setValues((v) => ({ ...v, name: t }))}
        error={errors.name}
      />
      <TextField
        label="Açıklama"
        onFilled
        multiline
        value={values.description ?? ''}
        onChangeText={(t) => setValues((v) => ({ ...v, description: t }))}
        error={errors.description}
        helper="İsteğe bağlı"
      />
      {formError ? <Banner tone="error" message={formError} /> : null}
      <View className="flex-row flex-wrap gap-3">
        <Button title="Kaydet" icon="check" onPress={save} loading={saving} />
        <Button title="Vazgeç" variant="text" onPress={onCancel} />
      </View>
    </Card>
  );
}
