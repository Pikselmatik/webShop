import { getPrices, type PriceMap } from '@/services/catalog';

import { useAsync } from './useAsync';
import { useSession } from './useSession';

/** Onaylı müşteri için ürün fiyatlarını getirir; anonim veya onay bekleyen kullanıcıda istek atmaz. */
export function usePrices(productIds: string[]): { prices: PriceMap; loading: boolean } {
  const { isApproved } = useSession();
  const key = productIds.join(',');
  const { data, loading } = useAsync(() => getPrices(productIds, isApproved), [key, isApproved]);
  return { prices: data ?? {}, loading };
}
