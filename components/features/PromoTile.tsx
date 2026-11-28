import type { ReactNode } from 'react';
import { View } from 'react-native';

import { cn, IconButton, PressableCard, Text, type CardVariant } from '@/components/ui';

export type PromoTileProps = {
  tone: Extract<CardVariant, `promo-${string}`>;
  title: string;
  subtitle?: string;
  eyebrow?: ReactNode;
  /** Kutunun sağ / alt tarafındaki görsel alan */
  art?: ReactNode;
  /** Alt kısımdaki buton vb. */
  action?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  titleVariant?: 'display-small' | 'headline-medium' | 'headline-small' | 'title-large';
  /** Metin sütununa ek sınıf (ör. sağdaki görsele yer açmak için `pr-24`) */
  contentClassName?: string;
  className?: string;
};

/**
 * Pastel renkli "bento" kutusu: başlık, kısa açıklama, sağ üstte ok butonu ve isteğe bağlı görsel.
 * Ana sayfadaki tanıtım alanında ve kategori ızgarasında kullanılır.
 */
export function PromoTile({
  tone,
  title,
  subtitle,
  eyebrow,
  art,
  action,
  onPress,
  accessibilityLabel,
  titleVariant = 'headline-small',
  contentClassName,
  className,
}: PromoTileProps) {
  return (
    <PressableCard
      variant={tone}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      disabled={!onPress}
      className={cn('flex-row p-6', className)}
    >
      <View className={cn('z-10 flex-1 justify-between gap-4', contentClassName)}>
        <View className={cn('gap-2', onPress && 'pr-12')}>
          {eyebrow}
          <Text variant={titleVariant} className="tracking-tight text-on-promo">
            {title}
          </Text>
          {subtitle ? (
            <Text variant="body-medium" className="max-w-md text-on-promo/70">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {action}
      </View>
      {art}
      {onPress ? (
        <View className="absolute right-4 top-4 z-20" pointerEvents="none">
          <IconButton icon="north-east" variant="surface" accessibilityLabel="" size={20} />
        </View>
      ) : null}
    </PressableCard>
  );
}
