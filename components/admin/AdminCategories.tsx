import { Image } from 'expo-image';
import { Switch, View } from 'react-native';

import { Banner, Card, cn, Loading, Pill, Text } from '@/components/ui';
import { FEATURES } from '@/constants/features';
import { useAsync } from '@/hooks/useAsync';
import { bumpCatalogVersion } from '@/hooks/useDataVersion';
import { useColors } from '@/hooks/useColors';
import { getCategoryStats, setCategoryFeatured } from '@/services/admin';
import { listCategories, listPopularCategories } from '@/services/catalog';
import { formatPrice } from '@/services/format';

export const POPULAR_LIMIT = 5;

/**
 * Yönetim > Kategoriler: "popüler" sabitleme. Sabitlenenler sol menüde ve tanıtım alanında önce
 * gelir; kalan yerler son 90 günün satış adedine göre otomatik dolar.
 */
export function AdminCategories() {
  const c = useColors();
  const categories = useAsync(listCategories, []);
  const stats = useAsync(getCategoryStats, []);
  const popular = useAsync(() => listPopularCategories(POPULAR_LIMIT), []);
  const error = categories.error ?? stats.error ?? popular.error;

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
            </Card>
          );
        })}
      </View>
    </View>
  );
}
