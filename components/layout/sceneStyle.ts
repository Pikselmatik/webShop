import type { ColorToken } from '@/constants/theme';

/**
 * Sekme ve yığın (stack) ekranlarının arka planı.
 *
 * MUTLAKA opak olmalı: gezinme kütüphanesi pasif sekmeleri ve alttaki yığın ekranlarını
 * kaldırmadan yerinde bırakır ve yalnız üstteki ekranın arka planıyla gizler. Şeffaf arka
 * planda menüden sayfa değiştirince sayfalar üst üste görünür.
 */
export function sceneStyle(c: Record<ColorToken, string>): { backgroundColor: string } {
  return { backgroundColor: c.surface };
}
