import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { PageHeader } from '@/components/layout/PageHeader';
import { Loading, Screen } from '@/components/ui';
import { useIsWide } from '@/hooks/useIsWide';
import { useSession } from '@/hooks/useSession';

/**
 * Yönetim sayfalarının ortak çerçevesi (Müşteriler, Siparişler, Ürünler, Kategoriler, Veri aktarımı).
 * Geniş ekranda sol menüden, dar ekranda Yönetim sekmesinden açılır (orada geri butonu gösterilir).
 */
export function ManageScreen({
  title,
  subtitle,
  allowed,
  children,
}: {
  title: string;
  subtitle?: string;
  allowed: (can: (p: string) => boolean, isAdmin: boolean) => boolean;
  children: ReactNode;
}) {
  const wide = useIsWide();
  const { loading, profile, can, isAdmin } = useSession();
  if (loading && !profile) return <Loading />;
  if (!allowed(can, isAdmin)) return <Redirect href="/" />;
  return (
    <Screen>
      <PageHeader title={title} subtitle={subtitle} back={!wide} />
      {children}
    </Screen>
  );
}
