import { Image } from 'expo-image';
import { router, usePathname } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { Avatar, Button, cn, IconButton, Text } from '@/components/ui';
import { promoTones } from '@/constants/theme';
import { FEATURES } from '@/constants/features';
import { useAsync } from '@/hooks/useAsync';
import { useNotifications } from '@/hooks/useNotifications';
import { listRoles } from '@/services/roles';
import { useCatalogVersion } from '@/hooks/useDataVersion';
import { useColors } from '@/hooks/useColors';
import { useSession } from '@/hooks/useSession';
import { listPopularCategories } from '@/services/catalog';

import { activeNavKey, visibleNavItems, type NavItem } from './nav';
import { ThemeToggle } from './ThemeToggle';

const dotClass: Record<(typeof promoTones)[number], string> = {
  'promo-sky': 'bg-promo-sky',
  'promo-mint': 'bg-promo-mint',
  'promo-butter': 'bg-promo-butter',
  'promo-peach': 'bg-promo-peach',
  'promo-lilac': 'bg-promo-lilac',
};

export function Logo({ compact }: { compact?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="webShop ana sayfa"
      onPress={() => router.navigate('/')}
      className="min-h-12 flex-row items-center gap-2.5"
    >
      <View className="h-10 w-10 items-center justify-center rounded-2xl bg-inverse-surface">
        <MaterialIcons name="storefront" size={22} color={c['inverse-on-surface']} />
      </View>
      {compact ? null : (
        <Text variant="title-large" weight="800" className="tracking-tight">
          webShop
        </Text>
      )}
    </Pressable>
  );
}

function NavRow({ item, active, badge, compact }: { item: NavItem; active: boolean; badge?: number; compact: boolean }) {
  const c = useColors();
  const color = active ? c['on-primary'] : c['on-surface-variant'];
  if (compact) {
    return (
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={item.label}
        accessibilityState={{ selected: active }}
        onPress={() => router.navigate(item.href)}
        className="items-center gap-1 py-1"
      >
        <View className={cn('h-11 w-14 items-center justify-center rounded-full', active ? 'bg-primary' : 'active:bg-surface-container-high')}>
          <MaterialIcons name={active ? item.activeIcon : item.icon} size={22} color={color} />
          {badge ? (
            <View className="absolute right-1.5 top-0.5 h-4 min-w-4 items-center justify-center rounded-full bg-tertiary px-1">
              <Text variant="label-small" className="text-[10px] leading-3 text-on-tertiary">
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        <Text variant="label-small" className={active ? 'text-on-surface' : 'text-on-surface-variant'}>
          {item.label}
        </Text>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      onPress={() => router.navigate(item.href)}
      className={cn(
        'min-h-12 flex-row items-center gap-3 rounded-full px-4',
        active ? 'bg-primary' : 'active:bg-surface-container-high',
      )}
    >
      <MaterialIcons name={active ? item.activeIcon : item.icon} size={22} color={color} />
      <Text variant="label-large" className={cn('flex-1', active ? 'text-on-primary' : 'text-on-surface-variant')}>
        {item.label}
      </Text>
      {badge ? (
        <View className={cn('h-6 min-w-6 items-center justify-center rounded-full px-1.5', active ? 'bg-on-primary' : 'bg-tertiary')}>
          <Text variant="label-small" className={active ? 'text-primary' : 'text-on-tertiary'}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Geniş ekran (web / iPad) sol menüsü. `compact` iken yalnız ikonlu ray olarak çizilir. */
export function Sidebar({ compact, width }: { compact: boolean; width: number }) {
  const pathname = usePathname();
  const active = activeNavKey(pathname);
  const { isSignedIn, isAdmin, isSalesRep, profile, isApproved, signOut, can } = useSession();
  const notes = useNotifications();
  const roles = useAsync(() => (isSignedIn ? listRoles() : Promise.resolve([])), [isSignedIn]);
  const roleName = roles.data?.find((r) => r.key === profile?.role)?.name;
  // Yöneticinin sabitledikleri önce, kalanı satışa göre (veritabanında popular_categories).
  // Özellik şimdilik pasif (constants/features.ts); açıkken yönetimdeki değişiklikte yenilenir.
  const catalogVersion = useCatalogVersion();
  const categories = useAsync(
    () => (FEATURES.popularCategories ? listPopularCategories(5) : Promise.resolve([])),
    [catalogVersion],
  );
  const items = visibleNavItems({ isSignedIn, can, isAdmin });
  const badges: Partial<Record<NavItem['key'], number>> = {
    approvals: notes.pending_orders,
    customers: notes.pending_members,
    allOrders: notes.pending_discount_approvals,
  };
  const badgeFor = (key: NavItem['key']) => {
    const n = badges[key] ?? 0;
    return n > 0 ? n : undefined;
  };

  return (
    <View style={{ width }} className="border-r border-outline-variant">
      <ScrollView contentContainerClassName={cn('flex-grow py-6', compact ? 'items-center px-2' : 'px-5')}>
        <View className={compact ? 'mb-6' : 'mb-8 px-1'}>
          <Logo compact={compact} />
        </View>

        <View className={compact ? 'gap-3' : 'gap-1'}>
          {items
            .filter((i) => i.section === 'shop')
            .map((item) => (
              <NavRow key={item.key} item={item} compact={compact} active={active === item.key} badge={badgeFor(item.key)} />
            ))}
        </View>

        {items.some((i) => i.section === 'manage') ? (
          <View className={cn('border-t border-outline-variant', compact ? 'mt-4 gap-3 pt-4' : 'mt-6 gap-1 pt-5')}>
            {compact ? null : (
              <Text variant="label-medium" className="mb-1 px-4 text-on-surface-variant">
                Yönetim
              </Text>
            )}
            {items
              .filter((i) => i.section === 'manage')
              .map((item) => (
                <NavRow key={item.key} item={item} compact={compact} active={active === item.key} badge={badgeFor(item.key)} />
              ))}
          </View>
        ) : null}

        {!compact && categories.data?.length ? (
          <View className="mt-8 gap-1 border-t border-outline-variant pt-6">
            <Text variant="label-medium" className="mb-2 px-4 text-on-surface-variant">
              Popüler kategoriler
            </Text>
            {categories.data.map((cat, i) => (
              <Pressable
                key={cat.id}
                accessibilityRole="link"
                onPress={() => router.push(`/category/${cat.slug}`)}
                className="min-h-11 flex-row items-center gap-3 rounded-full px-4 active:bg-surface-container-high"
              >
                <View className={cn('h-7 w-7 overflow-hidden rounded-full', dotClass[promoTones[i % promoTones.length] ?? 'promo-sky'])}>
                  {cat.image_url ? (
                    <Image source={cat.image_url} contentFit="cover" style={{ width: '100%', height: '100%' }} />
                  ) : null}
                </View>
                <Text variant="body-medium" className="flex-1 text-on-surface-variant" numberOfLines={1}>
                  {cat.name}
                </Text>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="link"
              onPress={() => router.navigate('/categories')}
              className="min-h-11 justify-center px-4"
            >
              <Text variant="label-medium" className="text-primary">
                Tümünü gör
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View className="flex-1" />

        <View className={compact ? 'items-center pt-6' : 'mt-6'}>
          <ThemeToggle compact={compact} />
        </View>


        {isSignedIn ? (
          compact ? (
            <View className="items-center gap-2 pt-6">
              <Pressable accessibilityRole="link" accessibilityLabel="Hesabım" onPress={() => router.navigate('/account')}>
                <Avatar name={profile?.full_name} />
              </Pressable>
              <IconButton icon="logout" accessibilityLabel="Çıkış yap" onPress={() => void signOut()} />
            </View>
          ) : (
            <View className="mt-6 gap-3 rounded-3xl bg-surface-container-low p-4">
              <View className="flex-row items-center gap-3">
                <Avatar name={profile?.full_name} />
                <View className="flex-1">
                  <Text variant="title-small" numberOfLines={1}>
                    {profile?.full_name || 'Üye'}
                  </Text>
                  <Text variant="body-small" className="text-on-surface-variant">
                    {!isApproved && !isAdmin ? 'Onay bekliyor' : (roleName ?? (isAdmin ? 'Yönetici' : isSalesRep ? 'Satış temsilcisi' : 'Müşteri'))}
                  </Text>
                </View>
              </View>
              <Button title="Çıkış yap" icon="logout" variant="outlined" onPress={() => void signOut()} />
            </View>
          )
        ) : compact ? (
          <IconButton icon="login" variant="dark" accessibilityLabel="Giriş yap" onPress={() => router.push('/auth/login')} />
        ) : (
          <View className="mt-6 gap-3 rounded-3xl bg-promo-butter p-4">
            <Text variant="title-small" className="text-on-promo">
              Toptan fiyatları görün
            </Text>
            <Text variant="body-small" className="text-on-promo/80">
              Üye olun, onaylandıktan sonra fiyatlar ve sipariş açılır.
            </Text>
            <Button title="Giriş yap" variant="dark" onPress={() => router.push('/auth/login')} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}
