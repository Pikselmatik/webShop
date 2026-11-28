import { getPrices, type PriceMap } from '@/services/catalog';

import { useAsync } from './useAsync';
import { useSession } from './useSession';

/** Giriş yapmış kullanıcı için verilen ürünlerin fiyatlarını getirir; anonimde boş döner. */
export function usePrices(productIds: string[]): { prices: PriceMap; loading: boolean } {
  const { isSignedIn } = useSession();
  const key = productIds.join(',');
  const { data, loading } = useAsync(() => getPrices(productIds, isSignedIn), [key, isSignedIn]);
  return { prices: data ?? {}, loading };
}
