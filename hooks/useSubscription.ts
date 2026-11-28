import { useMemo } from 'react';

import { defaultBillingProvider, type Feature, type Subscription } from '@/services/billing';

import { useSession } from './useSession';

export function useSubscription(): Subscription & { can: (feature: Feature) => boolean } {
  const { profile } = useSession();
  return useMemo(() => {
    const sub = defaultBillingProvider.getSubscription(profile);
    return { ...sub, can: (feature: Feature) => sub.features.includes(feature) };
  }, [profile]);
}
