import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

import { Banner, Loading, PressableCard, Screen, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { listCategories } from '@/services/catalog';

export default function CategoriesScreen() {
  const { data, loading, error } = useAsync(listCategories, []);
  const { width } = useWindowDimensions();
  const basis = width >= 720 ? 'w-[31%]' : 'w-[47%]';
  return (
    <Screen>
      <Text variant="headline-medium" className="mb-4">
        Kategoriler
      </Text>
      {error ? <Banner tone="error" message={error.message} /> : null}
      {loading ? <Loading /> : null}
      <View className="flex-row flex-wrap gap-3">
        {(data ?? []).map((c) => (
          <PressableCard
            key={c.id}
            accessibilityRole="link"
            accessibilityLabel={c.name}
            onPress={() => router.push(`/category/${c.slug}`)}
            className={basis}
          >
            <Image source={c.image_url ?? undefined} contentFit="cover" style={{ width: '100%', aspectRatio: 16 / 10 }} />
            <View className="gap-1 p-3">
              <Text variant="title-medium">{c.name}</Text>
              <Text variant="body-small" className="text-on-surface-variant" numberOfLines={2}>
                {c.description}
              </Text>
            </View>
          </PressableCard>
        ))}
      </View>
    </Screen>
  );
}
