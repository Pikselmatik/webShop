import { useSyncExternalStore } from 'react';

/**
 * Basit "veri değişti" sinyali: yönetim ekranında katalog (kategori / ürün) değiştirildiğinde
 * `bumpCatalogVersion()` çağrılır; `useCatalogVersion()` kullanan ekranlar (sol menü, mağaza)
 * sürüm numarası değiştiği için verilerini yeniden yükler.
 */
let catalogVersion = 0;
const listeners = new Set<() => void>();

export function bumpCatalogVersion(): void {
  catalogVersion += 1;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCatalogVersion(): number {
  return catalogVersion;
}

export function useCatalogVersion(): number {
  return useSyncExternalStore(subscribe, getCatalogVersion, getCatalogVersion);
}
