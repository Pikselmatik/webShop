import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { Button, Pill, Text } from '@/components/ui';
import { ROOMY_WIDTH, useAppLayout } from '@/hooks/useIsWide';
import type { Category, ProductWithCategory } from '@/services/catalog';

import type { PriceAccess } from './PriceTag';
import { PromoTile } from './PromoTile';

/** Ana tanıtım kutusundaki görsel kolaj: üç ürün görseli, yuvarlatılmış ve hafif döndürülmüş. */
function Collage({ images, size }: { images: string[]; size: number }) {
  const [a, b, c] = images;
  const tile = (uri: string | undefined, style: object, rot: string) =>
    uri ? (
      <View
        className="absolute overflow-hidden rounded-3xl border-4 border-surface bg-surface shadow-md shadow-black/10"
        style={[style, { transform: [{ rotate: rot }] }]}
      >
        <Image source={uri} contentFit="cover" style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
      </View>
    ) : null;
  return (
    <View style={{ width: size, height: size * 0.9 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {tile(b, { width: size * 0.5, height: size * 0.5, left: 0, top: size * 0.06 }, '-8deg')}
      {tile(c, { width: size * 0.46, height: size * 0.46, right: 0, top: size * 0.38 }, '7deg')}
      {tile(a, { width: size * 0.56, height: size * 0.56, left: size * 0.22, top: size * 0.2 }, '-2deg')}
    </View>
  );
}

export type HeroBentoProps = {
  access: PriceAccess;
  featured: ProductWithCategory[];
  categories: Category[];
  /** Öne çıkan kategori kutusunda gösterilecek kategori (en popüler) */
  highlight?: Category;
  productCount: number;
};

/**
 * Ana sayfanın üstündeki "bento" tanıtım alanı. İçerik gerçek katalog verisinden gelir
 * (kampanya / indirim uydurulmaz): öne çıkan ürün görselleri, öne çıkan kategori ve
 * kullanıcının üyelik durumuna göre bir çağrı kutusu.
 */
export function HeroBento({ access, featured, categories, highlight: preferred, productCount }: HeroBentoProps) {
  const { wide, contentWidth } = useAppLayout();
  const images = featured.map((p) => p.image_url).filter((u): u is string => !!u);
  const highlight = preferred ?? categories.find((c) => c.image_url) ?? categories[0];
  const roomy = contentWidth >= ROOMY_WIDTH;
  // Telefonda küçük kutular daha sade: küçük başlık, görselsiz.
  const smallTitle = wide ? 'headline-small' : 'title-large';

  const main = (
    <PromoTile
      tone="promo-sky"
      titleVariant={roomy ? 'display-small' : 'headline-medium'}
      eyebrow={<Pill label="B2B toptan tedarik" tone="surface" icon="bolt" />}
      title="İşletmenizin tüm ihtiyaçları tek yerde"
      subtitle={
        productCount > 0
          ? `${categories.length} kategoride ${productCount} ürün. Stok durumunu anlık görün, sipariş verin.`
          : 'Stok durumunu anlık görün, sipariş verin.'
      }
      action={
        <Button
          title="Kategorileri keşfet"
          variant="dark"
          icon="arrow-forward"
          iconRight
          className="self-start"
          onPress={() => router.navigate('/categories')}
        />
      }
      art={wide && images.length >= 3 ? <Collage images={images} size={roomy ? 260 : 220} /> : undefined}
      className={wide && roomy ? 'min-h-[300px] flex-[1.5]' : wide ? 'min-h-[260px]' : ''}
    />
  );

  const account =
    access === 'anon' ? (
      <PromoTile
        tone="promo-butter"
        titleVariant={smallTitle}
        title="Toptan fiyatlar üyelere özel"
        subtitle="Hesap açın; yönetici onayından sonra fiyatlar ve sipariş açılır."
        action={<Button title="Üye ol" variant="dark" className="self-start" onPress={() => router.push('/auth/register')} />}
        className="flex-1"
      />
    ) : access === 'pending' ? (
      <PromoTile
        tone="promo-butter"
        titleVariant={smallTitle}
        title="Üyeliğiniz inceleniyor"
        subtitle="Onaylandığında fiyatları görüp sipariş verebileceksiniz."
        eyebrow={<Pill label="Onay bekliyor" tone="surface" icon="schedule" />}
        className="flex-1"
      />
    ) : (
      <PromoTile
        tone="promo-butter"
        titleVariant={smallTitle}
        title="Siparişlerinizi takip edin"
        subtitle="Geçmiş siparişler ve durumları tek ekranda."
        onPress={() => router.push('/orders')}
        className="flex-1"
      />
    );

  const category = highlight ? (
    <PromoTile
      tone="promo-mint"
      eyebrow={<Pill label="Öne çıkan kategori" tone="surface" />}
      titleVariant={smallTitle}
      title={highlight.name}
      subtitle={highlight.description}
      onPress={() => router.push(`/category/${highlight.slug}`)}
      contentClassName={roomy && highlight.image_url ? 'pr-24' : undefined}
      art={
        roomy && highlight.image_url ? (
          <View className="absolute bottom-5 right-5 h-20 w-20 overflow-hidden rounded-full border-4 border-surface">
            <Image source={highlight.image_url} contentFit="cover" style={{ width: '100%', height: '100%' }} />
          </View>
        ) : undefined
      }
      className="flex-1"
    />
  ) : null;

  if (wide && roomy) {
    return (
      <View className="flex-row gap-6">
        {main}
        <View className="flex-1 gap-6">
          {account}
          {category}
        </View>
      </View>
    );
  }
  if (wide) {
    // iPad dikey gibi orta genişlikler: büyük kutu tam genişlikte, küçükler altında yan yana.
    return (
      <View className="gap-4">
        {main}
        <View className="flex-row gap-4">
          {account}
          {category}
        </View>
      </View>
    );
  }
  // Telefonda küçük kutular yatay kaydırılır; ürünler ilk ekranda daha erken görünür.
  return (
    <View className="gap-3">
      {main}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-3">
        <View style={{ width: Math.min(320, contentWidth * 0.8) }}>{account}</View>
        {category ? <View style={{ width: Math.min(320, contentWidth * 0.8) }}>{category}</View> : null}
      </ScrollView>
    </View>
  );
}

export function SectionTitle({ title, meta }: { title: string; meta?: string }) {
  return (
    <View className="flex-row items-end justify-between gap-3">
      <Text variant="title-large" className="tracking-tight">
        {title}
      </Text>
      {meta ? (
        <Text variant="label-large" className="text-on-surface-variant">
          {meta}
        </Text>
      ) : null}
    </View>
  );
}
