import { useEffect } from 'react';

import { getNotifications, type Notifications } from '@/services/roles';

import { useAsync } from './useAsync';
import { useCatalogVersion, useOrdersVersion } from './useDataVersion';
import { useSession } from './useSession';

const EMPTY: Notifications = { pending_members: 0, pending_orders: 0, pending_discount_approvals: 0 };
export const NOTIFICATION_REFRESH_MS = 60_000;

/** Bekleyen işlerin sayıları (izne göre); dakikada bir ve veri değişince yenilenir. */
export function useNotifications(): Notifications & { reload: () => void } {
  const { session } = useSession();
  const version = useCatalogVersion();
  const ordersVersion = useOrdersVersion();
  const state = useAsync(() => (session ? getNotifications() : Promise.resolve(EMPTY)), [session?.user.id, version, ordersVersion]);
  const { reload } = state;
  useEffect(() => {
    if (!session) return undefined;
    const t = setInterval(reload, NOTIFICATION_REFRESH_MS);
    return () => clearInterval(t);
  }, [session, reload]);
  return { ...(state.data ?? EMPTY), reload };
}

export function notificationTotal(n: Notifications): number {
  return n.pending_members + n.pending_orders + n.pending_discount_approvals;
}
