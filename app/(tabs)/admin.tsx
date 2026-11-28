import { Redirect } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AdminCategories, AdminMembers, AdminOrders, AdminOverview, AdminProducts, AdminRoles } from '@/components/admin';
import { canSeeAdminArea, PageHeader } from '@/components/layout';
import { Chip, ChipRow, Loading, Screen, Text } from '@/components/ui';
import { useNotifications } from '@/hooks/useNotifications';
import { useSession } from '@/hooks/useSession';

type Tab = 'overview' | 'members' | 'orders' | 'products' | 'categories' | 'roles';
type TabIcon = 'insights' | 'group' | 'receipt-long' | 'inventory-2' | 'grid-view' | 'admin-panel-settings';

/** Her sekme ancak ilgili izinle görünür; "Roller ve izinler" yalnız yöneticide. */
export const ADMIN_TABS: { key: Tab; label: string; icon: TabIcon; visible: (can: (p: string) => boolean, isAdmin: boolean) => boolean }[] = [
  { key: 'overview', label: 'Genel bakış', icon: 'insights', visible: (can) => can('reports.view') },
  { key: 'members', label: 'Üyeler', icon: 'group', visible: (can) => can('members.view') || can('members.approve') || can('members.manage') },
  { key: 'orders', label: 'Siparişler', icon: 'receipt-long', visible: (can) => can('orders.view_all') || can('orders.approve_status_changes') },
  { key: 'products', label: 'Ürünler', icon: 'inventory-2', visible: (can) => can('catalog.manage') },
  { key: 'categories', label: 'Kategoriler', icon: 'grid-view', visible: (can) => can('catalog.manage') },
  { key: 'roles', label: 'Roller ve izinler', icon: 'admin-panel-settings', visible: (_can, isAdmin) => isAdmin },
];

export default function AdminScreen() {
  const { loading, profile, can, isAdmin } = useSession();
  const notes = useNotifications();
  const tabs = ADMIN_TABS.filter((t) => t.visible(can, isAdmin));
  const [picked, setTab] = useState<Tab | null>(null);
  const tab = picked && tabs.some((t) => t.key === picked) ? picked : tabs[0]?.key;

  // Profil ilk kez yüklenirken bekle; sonraki yenilemelerde sekme durumu kaybolmasın.
  if (loading && !profile) return <Loading />;
  if (!canSeeAdminArea(can) || !tab) return <Redirect href="/" />;

  const badge = (key: Tab) => (key === 'members' ? notes.pending_members : key === 'orders' ? notes.pending_status_requests : 0);

  return (
    <Screen>
      <PageHeader title="Yönetim" subtitle="Satışlar, üyeler, siparişler, ürünler, roller" />
      <ChipRow className="mb-6">
        {tabs.map((t) => (
          <View key={t.key}>
            <Chip label={t.label} icon={t.icon} selected={tab === t.key} onPress={() => setTab(t.key)} />
            {badge(t.key) > 0 ? (
              <View className="absolute -right-1 -top-1 h-5 min-w-5 items-center justify-center rounded-full bg-tertiary px-1" pointerEvents="none">
                <Text variant="label-small" className="text-on-tertiary">
                  {badge(t.key)}
                </Text>
              </View>
            ) : null}
          </View>
        ))}
      </ChipRow>
      {tab === 'overview' ? (
        <AdminOverview onOpen={setTab} />
      ) : tab === 'members' ? (
        <AdminMembers />
      ) : tab === 'orders' ? (
        <AdminOrders />
      ) : tab === 'products' ? (
        <AdminProducts />
      ) : tab === 'categories' ? (
        <AdminCategories />
      ) : (
        <AdminRoles />
      )}
    </Screen>
  );
}
