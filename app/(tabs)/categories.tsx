import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';

import { PromoTile } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Banner, Loading, Screen } from '@/components/ui';
import { promoTones } from '@/constants/theme';
import { useAsync } from '@/hooks/useAsync';
import { useAppLayout } from '@/hooks/useIsWide';
import { listCategories } from '@/services/catalog';

function categoryColumns(contentWidth: number): number {
  if (contentWidth >= 960) return 3;
  if (contentWidth >= 520) return 2;
  return 1;
}

export default function CategoriesScreen() {
  const { data, loading, error } = useAsync(listCategories, []);
  const { wide, contentWidth } = useAppLayout();
  const columns = categoryColumns(contentWidth);
  const gap = wide ? 24 : 12;
  const inner = Math.min(contentWidth, 1152) - (wide ? 64 : 32);
  const tileWidth = Math.floor((inner - gap * (columns - 1)) / columns);

  return (
    <Screen>
      <PageHeader title="Kategoriler" subtitle={data ? `${data.length} kategori` : undefined} />
      {error ? <Banner tone="error" message={error.message} /> : null}
      {loading ? <Loading /> : null}
      <View className="flex-row flex-wrap" style={{ gap }}>
        {(data ?? []).map((c, i) => (
          <View key={c.id} style={{ width: tileWidth }}>
            <PromoTile
              tone={promoTones[i % promoTones.length] ?? 'promo-sky'}
              titleVariant="title-large"
              title={c.name}
              subtitle={c.description}
              onPress={() => router.push(`/category/${c.slug}`)}
              contentClassName="pr-28"
              className="min-h-[168px]"
              art={
                c.image_url ? (
                  <View className="absolute bottom-5 right-5 h-24 w-24 overflow-hidden rounded-3xl border-4 border-surface">
                    <Image source={c.image_url} contentFit="cover" style={{ width: '100%', height: '100%' }} />
                  </View>
                ) : undefined
              }
            />
          </View>
        ))}
      </View>
    </Screen>
  );
}
