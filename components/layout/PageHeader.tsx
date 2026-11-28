import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Avatar, cn, IconButton, Text } from '@/components/ui';
import { useCart } from '@/hooks/useCart';
import { useColors } from '@/hooks/useColors';
import { ROOMY_WIDTH, useAppLayout } from '@/hooks/useIsWide';
import { useSession } from '@/hooks/useSession';

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Geniş ekranda sağ üstteki sepet hapı: "Sepet · 3". */
export function CartPill() {
  const c = useColors();
  const { count } = useCart();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={count > 0 ? `Sepet, ${count} ürün` : 'Sepet'}
      onPress={() => router.navigate('/cart')}
      className="min-h-12 flex-row items-center gap-2 rounded-full bg-surface-container-low pl-4 pr-2 active:bg-surface-container-high"
    >
      <MaterialIcons name="shopping-bag" size={20} color={c['on-surface']} />
      <Text variant="label-large">Sepet</Text>
      <View className={cn('h-8 min-w-8 items-center justify-center rounded-full px-2', count > 0 ? 'bg-inverse-surface' : 'bg-surface-container-high')}>
        <Text variant="label-medium" className={count > 0 ? 'text-inverse-on-surface' : 'text-on-surface-variant'}>
          {count > 99 ? '99+' : count}
        </Text>
      </View>
    </Pressable>
  );
}

export type PageHeaderProps = {
  title: string;
  subtitle?: string;
  /** Geri butonu göster (detay sayfaları) */
  back?: boolean;
  /** Başlığın sağında, global işlemlerden önce (ör. arama kutusu) */
  right?: ReactNode;
  /** Başlığın üstündeki küçük etiket (ör. kategori adı) */
  eyebrow?: ReactNode;
  className?: string;
};

/**
 * Sayfa başlığı. Geniş ekranda sağda sepet hapı ve kullanıcı avatarı da gösterilir
 * (sol menüyle birlikte uygulamanın üst çubuğunu oluşturur).
 */
export function PageHeader({ title, subtitle, back, right, eyebrow, className }: PageHeaderProps) {
  const { wide, contentWidth } = useAppLayout();
  // Geniş içerik alanında başlık, arama ve global işlemler tek satır; daha darda iki satır.
  const inline = wide && contentWidth >= ROOMY_WIDTH;
  const { count } = useCart();
  const { isSignedIn, profile } = useSession();

  const globals = wide ? (
    <View className="flex-row items-center gap-3">
      <CartPill />
      {isSignedIn ? (
        <Pressable accessibilityRole="link" accessibilityLabel="Hesabım" onPress={() => router.navigate('/account')}>
          <Avatar name={profile?.full_name} size={48} />
        </Pressable>
      ) : null}
    </View>
  ) : !wide && back ? (
    <IconButton
      icon="shopping-bag"
      variant="tonal"
      accessibilityLabel="Sepet"
      badge={count}
      onPress={() => router.navigate('/cart')}
    />
  ) : null;

  return (
    // Alt boşluk className ile verilmediyse varsayılan mb-6 (iki mb-* sınıfı çakışmasın).
    <View className={cn(!/(^|\s)mb-/.test(className ?? '') && 'mb-6', 'gap-4', inline && 'flex-row items-center', className)}>
      <View className="flex-1 flex-row items-center gap-3">
        {back ? <IconButton icon="arrow-back" variant="tonal" accessibilityLabel="Geri" onPress={goBack} /> : null}
        <View className="flex-1">
          {eyebrow}
          <Text
            variant={wide ? 'headline-large' : 'headline-medium'}
            accessibilityRole="header"
            className="tracking-tight"
            numberOfLines={2}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text variant="body-medium" className="mt-0.5 text-on-surface-variant">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {inline ? null : globals}
      </View>
      {inline ? (
        <View className="flex-row items-center gap-3">
          {right}
          {globals}
        </View>
      ) : right ? (
        <View className="w-full flex-row items-center gap-3">{right}</View>
      ) : null}
    </View>
  );
}
