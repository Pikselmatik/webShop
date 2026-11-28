import { priceAccess, type PriceAccess } from '@/components/features/PriceTag';

import { useSession } from './useSession';

export function usePriceAccess(): PriceAccess {
  const { isSignedIn, isApproved } = useSession();
  return priceAccess(isSignedIn, isApproved);
}
