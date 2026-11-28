import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useCart } from '@/hooks/useCart';
import { useColors } from '@/hooks/useColors';
import { useIsWide } from '@/hooks/useIsWide';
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

/**
 * Dar ekranlarda alt gezinme çubuğu (Bottom Navigation),
 * geniş ekranlarda sol gezinme rayı (Navigation Rail).
 */
export default function TabsLayout() {
  const c = useColors();
  const wide = useIsWide();
  const { count } = useCart();
  const { isAdmin } = useSession();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarVariant: wide ? 'material' : 'uikit',
        tabBarLabelPosition: wide ? 'below-icon' : undefined,
        tabBarActiveTintColor: c['on-secondary-container'],
        tabBarInactiveTintColor: c['on-surface-variant'],
        tabBarActiveBackgroundColor: wide ? c['secondary-container'] : undefined,
        tabBarStyle: { backgroundColor: c['surface-container'], borderColor: c['outline-variant'] },
        tabBarItemStyle: { minHeight: 56 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Mağaza', tabBarIcon: icon('storefront') }} />
      <Tabs.Screen name="categories" options={{ title: 'Kategoriler', tabBarIcon: icon('category') }} />
      <Tabs.Screen
        name="cart"
        options={{ title: 'Sepet', tabBarIcon: icon('shopping-cart'), tabBarBadge: count > 0 ? count : undefined }}
      />
      <Tabs.Screen name="account" options={{ title: 'Hesabım', tabBarIcon: icon('person') }} />
      <Tabs.Screen
        name="admin"
        options={{
          title: 'Yönetim',
          tabBarIcon: icon('admin-panel-settings'),
          // href: null kullanılmaz; profil yüklenmeden önce doğrudan /admin adresine gelen yönetici yönlendirilirdi.
          // Yetki kontrolü ekranın kendisinde ve veritabanında (RLS) yapılır.
          tabBarItemStyle: isAdmin ? { minHeight: 56 } : { display: 'none' },
        }}
      />
    </Tabs>
  );
}
