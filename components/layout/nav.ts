import type { ComponentProps } from 'react';
import type MaterialIcons from '@expo/vector-icons/MaterialIcons';

export type NavIcon = ComponentProps<typeof MaterialIcons>['name'];

export type NavKey = 'home' | 'categories' | 'cart' | 'orders' | 'approvals' | 'account' | 'admin';

export type NavItem = {
  key: NavKey;
  label: string;
  href: '/' | '/categories' | '/cart' | '/orders' | '/approvals' | '/account' | '/admin';
  icon: NavIcon;
  activeIcon: NavIcon;
  /** Görünürlük: giriş gerekli, belirli izin veya yönetim alanına erişim */
  requires?: 'signedIn' | 'approver' | 'adminArea';
};

export const NAV_ITEMS: NavItem[] = [
  { key: 'home', label: 'Keşfet', href: '/', icon: 'explore', activeIcon: 'explore' },
  { key: 'categories', label: 'Kategoriler', href: '/categories', icon: 'grid-view', activeIcon: 'grid-view' },
  { key: 'cart', label: 'Sepet', href: '/cart', icon: 'shopping-bag', activeIcon: 'shopping-bag' },
  { key: 'orders', label: 'Siparişlerim', href: '/orders', icon: 'receipt-long', activeIcon: 'receipt-long', requires: 'signedIn' },
  { key: 'approvals', label: 'Onay bekleyenler', href: '/approvals', icon: 'pending-actions', activeIcon: 'pending-actions', requires: 'approver' },
  { key: 'account', label: 'Hesabım', href: '/account', icon: 'person-outline', activeIcon: 'person' },
  { key: 'admin', label: 'Yönetim', href: '/admin', icon: 'tune', activeIcon: 'tune', requires: 'adminArea' },
];

/** Yönetim alanındaki sekmeleri açan izinler (en az biri yeterli). */
export const ADMIN_AREA_PERMISSIONS = [
  'reports.view',
  'members.view',
  'members.approve',
  'members.manage',
  'orders.view_all',
  'orders.approve_status_changes',
  'catalog.manage',
];

export function canSeeAdminArea(can: (p: string) => boolean): boolean {
  return ADMIN_AREA_PERMISSIONS.some(can);
}

/** Adres çubuğundaki yola göre menüde hangi öğenin seçili görüneceği. */
export function activeNavKey(pathname: string): NavKey {
  if (pathname.startsWith('/categor')) return 'categories';
  if (pathname.startsWith('/cart')) return 'cart';
  if (pathname.startsWith('/orders')) return 'orders';
  if (pathname.startsWith('/approvals')) return 'approvals';
  if (pathname.startsWith('/account') || pathname.startsWith('/auth')) return 'account';
  if (pathname.startsWith('/admin')) return 'admin';
  return 'home';
}

/** Yönetici her izne sahiptir ama sipariş durumunu temsilci günceller; onay sayfası yöneticide gösterilmez. */
export function visibleNavItems(opts: { isSignedIn: boolean; can: (p: string) => boolean; isAdmin?: boolean }): NavItem[] {
  return NAV_ITEMS.filter((i) => {
    if (!i.requires) return true;
    if (!opts.isSignedIn) return false;
    if (i.requires === 'signedIn') return true;
    if (i.requires === 'approver') return !opts.isAdmin && opts.can('orders.update_status');
    return canSeeAdminArea(opts.can);
  });
}
