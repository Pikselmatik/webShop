import { Redirect } from 'expo-router';
import { useState } from 'react';

import { AdminCategories, AdminMembers, AdminOrders, AdminOverview, AdminProducts } from '@/components/admin';
import { PageHeader } from '@/components/layout';
import { Chip, ChipRow, Loading, Screen } from '@/components/ui';
import { useSession } from '@/hooks/useSession';

type Tab = 'overview' | 'members' | 'orders' | 'products' | 'categories';

const TABS: { key: Tab; label: string; icon: 'insights' | 'group' | 'receipt-long' | 'inventory-2' | 'grid-view' }[] = [
  { key: 'overview', label: 'Genel bakış', icon: 'insights' },
  { key: 'members', label: 'Üyeler', icon: 'group' },
  { key: 'orders', label: 'Siparişler', icon: 'receipt-long' },
  { key: 'products', label: 'Ürünler', icon: 'inventory-2' },
  { key: 'categories', label: 'Kategoriler', icon: 'grid-view' },
];

/** structure.md > Yönetici: sitedeki her şeyi yapabilir. Yetki veritabanında (RLS) zorlanır. */
export default function AdminScreen() {
  const { isAdmin, loading, profile } = useSession();
  const [tab, setTab] = useState<Tab>('overview');

  // Profil ilk kez yüklenirken bekle; sonraki yenilemelerde sekme durumu kaybolmasın.
  if (loading && !profile) return <Loading />;
  if (!isAdmin) return <Redirect href="/" />;

  return (
    <Screen>
      <PageHeader title="Yönetim" subtitle="Satışlar, üyeler, siparişler, ürünler ve kategoriler" />
      <ChipRow className="mb-6">
        {TABS.map((t) => (
          <Chip key={t.key} label={t.label} icon={t.icon} selected={tab === t.key} onPress={() => setTab(t.key)} />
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
      ) : (
        <AdminCategories />
      )}
    </Screen>
  );
}
