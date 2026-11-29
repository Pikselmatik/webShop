import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { canSeeAdminArea, sceneStyle } from '@/components/layout';
import { fontFamilies } from '@/constants/theme';
import { useCart } from '@/hooks/useCart';
import { useColors } from '@/hooks/useColors';
import { useIsWide } from '@/hooks/useIsWide';
import { useNotifications } from '@/hooks/useNotifications';
import { useSession } from '@/hooks/useSession';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

function TabIcon({ name, color, size }: { name: IconName; color: ColorValue; size: number }) {
  return <MaterialIcons name={name} color={typeof color === 'string' ? color : undefined} size={size} />;
}

const icon = (name: IconName) => {
  const render = ({ color, size }: { color: ColorValue; size: number }) => (
    <TabIcon name={name} color={color} size={size} />
  );
  return render;
};

const hiddenTabBar = () => null;

/**
 * Dar ekranlarda alt gezinme çubuğu. Geniş ekranlarda (web, iPad) gezinme AppShell'deki
 * sol menüden yapılır; buradaki çubuk gizlenir.
 */
export default function TabsLayout() {
  const c = useColors();
  const wide = useIsWide();
  const { count } = useCart();
  const { can, isSignedIn, isAdmin } = useSession();
  const notes = useNotifications();
  const adminArea = isSignedIn && canSeeAdminArea(can, isAdmin);
  const approver = isSignedIn && !isAdmin && can('orders.update_status');

  return (
    <Tabs
      tabBar={wide ? hiddenTabBar : undefined}
      screenOptions={{
        headerShown: false,
        sceneStyle: sceneStyle(c),
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c['on-surface-variant'],
        tabBarLabelStyle: { fontFamily: fontFamilies['600'], fontSize: 11 },
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c['outline-variant'] },
        tabBarBadgeStyle: { backgroundColor: c.tertiary, color: c['on-tertiary'], fontFamily: fontFamilies['700'] },
        tabBarItemStyle: { minHeight: 56 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Keşfet', tabBarIcon: icon('explore') }} />
      <Tabs.Screen name="categories" options={{ title: 'Kategoriler', tabBarIcon: icon('grid-view') }} />
      <Tabs.Screen
        name="cart"
        options={{ title: 'Sepet', tabBarIcon: icon('shopping-bag'), tabBarBadge: count > 0 ? count : undefined }}
      />
      <Tabs.Screen
        name="approvals"
        options={{
          title: 'Onaylar',
          tabBarIcon: icon('pending-actions'),
          tabBarBadge: notes.pending_orders > 0 ? notes.pending_orders : undefined,
          tabBarItemStyle: approver ? { minHeight: 56 } : { display: 'none' },
        }}
      />
      <Tabs.Screen name="account" options={{ title: 'Hesabım', tabBarIcon: icon('person-outline') }} />
      <Tabs.Screen
        name="admin"
        options={{
          title: 'Yönetim',
          tabBarIcon: icon('tune'),
          // href: null kullanılmaz; profil yüklenmeden önce doğrudan /admin adresine gelen yönetici yönlendirilirdi.
          // Yetki kontrolü ekranın kendisinde ve veritabanında (RLS) yapılır.
          tabBarBadge: notes.pending_members + notes.pending_discount_approvals > 0 ? notes.pending_members + notes.pending_discount_approvals : undefined,
          tabBarItemStyle: adminArea ? { minHeight: 56 } : { display: 'none' },
        }}
      />
    </Tabs>
  );
}
