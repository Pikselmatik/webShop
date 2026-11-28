import type { ComponentProps } from 'react';
import type MaterialIcons from '@expo/vector-icons/MaterialIcons';

export type NavIcon = ComponentProps<typeof MaterialIcons>['name'];

export type NavItem = {
  key: 'home' | 'categories' | 'cart' | 'orders' | 'account' | 'admin';
  label: string;
  href: '/' | '/categories' | '/cart' | '/orders' | '/account' | '/admin';
  icon: NavIcon;
  activeIcon: NavIcon;
  /** Yalnız giriş yapmış kullanıcıya / yalnız yöneticiye göster */
  requires?: 'signedIn' | 'admin';
};

export const NAV_ITEMS: NavItem[] = [
  { key: 'home', label: 'Keşfet', href: '/', icon: 'explore', activeIcon: 'explore' },
  { key: 'categories', label: 'Kategoriler', href: '/categories', icon: 'grid-view', activeIcon: 'grid-view' },
  { key: 'cart', label: 'Sepet', href: '/cart', icon: 'shopping-bag', activeIcon: 'shopping-bag' },
  { key: 'orders', label: 'Siparişlerim', href: '/orders', icon: 'receipt-long', activeIcon: 'receipt-long', requires: 'signedIn' },
  { key: 'account', label: 'Hesabım', href: '/account', icon: 'person-outline', activeIcon: 'person' },
  { key: 'admin', label: 'Yönetim', href: '/admin', icon: 'tune', activeIcon: 'tune', requires: 'admin' },
];

/** Adres çubuğundaki yola göre menüde hangi öğenin seçili görüneceği. */
export function activeNavKey(pathname: string): NavItem['key'] {
  if (pathname.startsWith('/categor')) return 'categories';
  if (pathname.startsWith('/cart')) return 'cart';
  if (pathname.startsWith('/orders')) return 'orders';
  if (pathname.startsWith('/account') || pathname.startsWith('/auth')) return 'account';
  if (pathname.startsWith('/admin')) return 'admin';
  return 'home';
}

export function visibleNavItems(opts: { isSignedIn: boolean; isAdmin: boolean }): NavItem[] {
  return NAV_ITEMS.filter(
    (i) => !i.requires || (i.requires === 'signedIn' ? opts.isSignedIn : opts.isAdmin),
  );
}
