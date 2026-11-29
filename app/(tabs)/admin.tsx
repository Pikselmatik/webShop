import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Redirect, router, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AdminMembers, AdminOverview, AdminRoles } from '@/components/admin';
import {
  canManageCatalog,
  canManageCustomers,
  canManageOrders,
  canSeeAdminArea,
  canSeeAdminPanel,
  PageHeader,
} from '@/components/layout';
import { Chip, ChipRow, Loading, PressableCard, Screen, Text } from '@/components/ui';
import { useColors } from '@/hooks/useColors';
import { useIsWide } from '@/hooks/useIsWide';
import { useNotifications } from '@/hooks/useNotifications';
import { useSession } from '@/hooks/useSession';

type Tab = 'overview' | 'staff' | 'roles';
type TabIcon = 'insights' | 'badge' | 'admin-panel-settings';
type Can = (p: string) => boolean;

/** Her sekme ancak ilgili izinle görünür; "Roller ve izinler" yalnız yöneticide. */
export const ADMIN_TABS: { key: Tab; label: string; icon: TabIcon; visible: (can: Can, isAdmin: boolean) => boolean }[] = [
  { key: 'overview', label: 'Genel bakış', icon: 'insights', visible: (can) => can('reports.view') },
  { key: 'staff', label: 'Personel', icon: 'badge', visible: (can) => can('members.view') || can('members.manage') },
  { key: 'roles', label: 'Roller ve izinler', icon: 'admin-panel-settings', visible: (_can, isAdmin) => isAdmin },
];

type Shortcut = {
  href: Href;
  label: string;
  icon: 'storefront' | 'receipt-long' | 'inventory-2' | 'category' | 'table-view';
  visible: (can: Can, isAdmin: boolean) => boolean;
  badge?: 'pending_members' | 'pending_discount_approvals';
};

/** Dar ekranda sol menü yok: yönetim sayfalarına buradan gidilir. */
const SHORTCUTS: Shortcut[] = [
  { href: '/manage/customers', label: 'Müşteriler', icon: 'storefront', visible: canManageCustomers, badge: 'pending_members' },
  { href: '/manage/orders', label: 'Siparişler', icon: 'receipt-long', visible: canManageOrders, badge: 'pending_discount_approvals' },
  { href: '/manage/products', label: 'Ürünler', icon: 'inventory-2', visible: canManageCatalog },
  { href: '/manage/categories', label: 'Kategoriler', icon: 'category', visible: canManageCatalog },
  { href: '/manage/data', label: 'Excel ile aktarım', icon: 'table-view', visible: (can) => canManageCatalog(can) || can('members.manage') },
];

export default function AdminScreen() {
  const c = useColors();
  const wide = useIsWide();
  const { loading, profile, can, isAdmin } = useSession();
  const notes = useNotifications();
  const tabs = canSeeAdminPanel(can, isAdmin) ? ADMIN_TABS.filter((t) => t.visible(can, isAdmin)) : [];
  const shortcuts = wide ? [] : SHORTCUTS.filter((s) => s.visible(can, isAdmin));
  const [picked, setTab] = useState<Tab | null>(null);
  const tab = picked && tabs.some((t) => t.key === picked) ? picked : tabs[0]?.key;

  // Profil ilk kez yüklenirken bekle; sonraki yenilemelerde sekme durumu kaybolmasın.
  if (loading && !profile) return <Loading />;
  if (!canSeeAdminArea(can, isAdmin) || (!tab && shortcuts.length === 0)) return <Redirect href="/" />;

  return (
    <Screen>
      <PageHeader title="Yönetim" subtitle="Genel bakış, personel, roller ve izinler" />
      {shortcuts.length ? (
        <View className="mb-6 flex-row flex-wrap gap-3">
          {shortcuts.map((s) => {
            const n = s.badge ? notes[s.badge] : 0;
            return (
              <PressableCard
                key={s.label}
                variant="filled"
                accessibilityLabel={s.label}
                onPress={() => router.push(s.href)}
                className="min-h-12 min-w-40 flex-1 flex-row items-center gap-3 p-4"
              >
                <MaterialIcons name={s.icon} size={22} color={c['on-surface']} />
                <Text variant="title-small" className="flex-1">
                  {s.label}
                </Text>
                {n > 0 ? (
                  <View className="h-6 min-w-6 items-center justify-center rounded-full bg-tertiary px-1.5">
                    <Text variant="label-small" className="text-on-tertiary">
                      {n}
                    </Text>
                  </View>
                ) : null}
              </PressableCard>
            );
          })}
        </View>
      ) : null}
      {tab ? (
        <>
          <ChipRow className="mb-6">
            {tabs.map((t) => (
              <Chip key={t.key} label={t.label} icon={t.icon} selected={tab === t.key} onPress={() => setTab(t.key)} />
            ))}
          </ChipRow>
          {tab === 'overview' ? (
            <AdminOverview
              onOpen={(target) =>
                router.push(target === 'members' ? '/manage/customers' : target === 'orders' ? '/manage/orders' : '/manage/products')
              }
            />
          ) : tab === 'staff' ? (
            <AdminMembers mode="staff" />
          ) : (
            <AdminRoles />
          )}
        </>
      ) : null}
    </Screen>
  );
}
