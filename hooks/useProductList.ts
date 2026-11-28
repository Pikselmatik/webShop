import { useCallback, useEffect, useRef, useState } from 'react';

import { DEFAULT_PAGE_SIZE, listProducts, type ProductWithCategory } from '@/services/catalog';

/** Sayfalı ürün listesi: filtre değişince baştan yükler, loadMore ile sonraki sayfayı ekler. */
/** `version` değişince (ör. yönetimde ürün kaydedilince) liste baştan yüklenir. */
export function useProductList({ categoryId, search, version = 0 }: { categoryId?: string; search?: string; version?: number }) {
  const [products, setProducts] = useState<ProductWithCategory[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const reqId = useRef(0);

  const load = useCallback(
    async (nextPage: number) => {
      const id = ++reqId.current;
      setLoading(true);
      setError(null);
      try {
        const result = await listProducts({ categoryId, search, page: nextPage, pageSize: DEFAULT_PAGE_SIZE });
        if (id !== reqId.current) return;
        setProducts((prev) => (nextPage === 0 ? result.items : [...prev, ...result.items]));
        setPage(nextPage);
        setTotal(result.total);
        setHasMore(result.hasMore);
      } catch (e) {
        if (id === reqId.current) setError(e instanceof Error ? e : new Error(String(e)));
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version yalnız yeniden yükleme tetikler
    [categoryId, search, version],
  );

  useEffect(() => {
    void load(0);
  }, [load]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore) void load(page + 1);
  }, [hasMore, load, loading, page]);

  return { products, total, hasMore, loading, error, loadMore, reload: () => load(0) };
}
