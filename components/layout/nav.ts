import type { ComponentProps } from 'react';
import type MaterialIcons from '@expo/vector-icons/MaterialIcons';

export type NavIcon = ComponentProps<typeof MaterialIcons>['name'];

export type NavKey =
  | 'home'
  | 'categories'
  | 'cart'
  | 'orders'
  | 'approvals'
  | 'customers'
  | 'allOrders'
  | 'products'
  | 'manageCategories'
  | 'admin'
  | 'account';

export type NavHref =
  | '/'
  | '/categories'
  | '/cart'
  | '/orders'
  | '/approvals'
  | '/manage/customers'
  | '/manage/orders'
  | '/manage/products'
  | '/manage/categories'
  | '/admin';

export type Can = (p: string) => boolean;
export type NavContext = { isSignedIn: boolean; can: Can; isAdmin?: boolean };

export type NavItem = {
  key: NavKey;
  label: string;
  href: NavHref;
  icon: NavIcon;
  activeIcon: NavIcon;
  /** `shop`: mağaza, `manage`: sol menüde "Yönetim" başlığı altında */
  section: 'shop' | 'manage';
  /** Görünürlük (giriş yapılmışsa); yoksa herkese açık */
  visible?: (ctx: NavContext) => boolean;
};

/** Yönetim sayfalarının izinleri (sayfanın kendisi ve veritabanı da kontrol eder). */
export const canManageCustomers = (can: Can) => can('members.view') || can('members.approve') || can('members.manage');
export const canManageOrders = (can: Can) => can('orders.view_all') || can('orders.approve_status_changes');
export const canManageCatalog = (can: Can) => can('catalog.manage');
/** Yönetim paneli: genel bakış, personel, roller ve izinler. */
export const canSeeAdminPanel = (can: Can, isAdmin?: boolean) =>
  Boolean(isAdmin) || can('reports.view') || can('members.manage');

export const NAV_ITEMS: NavItem[] = [
  { key: 'home', label: 'Keşfet', href: '/', icon: 'explore', activeIcon: 'explore', section: 'shop' },
  { key: 'categories', label: 'Kategoriler', href: '/categories', icon: 'grid-view', activeIcon: 'grid-view', section: 'shop' },
  {
    key: 'orders',
    label: 'Siparişlerim',
    href: '/orders',
    icon: 'receipt-long',
    activeIcon: 'receipt-long',
    section: 'shop',
    // Tüm siparişleri gören (yönetici) "Siparişler" sayfasını kullanır; kendi adına sipariş veremez.
    visible: ({ can }) => !can('orders.view_all'),
  },
  {
    key: 'approvals',
    label: 'Onay bekleyenler',
    href: '/approvals',
    icon: 'pending-actions',
    activeIcon: 'pending-actions',
    section: 'shop',
    // Yönetici her izne sahiptir ama sipariş durumunu temsilci günceller; onay sayfası yöneticide gösterilmez.
    visible: ({ can, isAdmin }) => !isAdmin && can('orders.update_status'),
  },
  { key: 'customers', label: 'Müşteriler', href: '/manage/customers', icon: 'storefront', activeIcon: 'storefront', section: 'manage', visible: ({ can }) => canManageCustomers(can) },
  { key: 'allOrders', label: 'Siparişler', href: '/manage/orders', icon: 'receipt-long', activeIcon: 'receipt-long', section: 'manage', visible: ({ can }) => canManageOrders(can) },
  { key: 'products', label: 'Ürünler', href: '/manage/products', icon: 'inventory-2', activeIcon: 'inventory-2', section: 'manage', visible: ({ can }) => canManageCatalog(can) },
  { key: 'manageCategories', label: 'Kategoriler', href: '/manage/categories', icon: 'category', activeIcon: 'category', section: 'manage', visible: ({ can }) => canManageCatalog(can) },
  { key: 'admin', label: 'Panel ve personel', href: '/admin', icon: 'tune', activeIcon: 'tune', section: 'manage', visible: ({ can, isAdmin }) => canSeeAdminPanel(can, isAdmin) },
];

/** Herhangi bir yönetim sayfasına erişim (dar ekranda "Yönetim" sekmesi). */
export function canSeeAdminArea(can: Can, isAdmin?: boolean): boolean {
  return canManageCustomers(can) || canManageOrders(can) || canManageCatalog(can) || canSeeAdminPanel(can, isAdmin);
}

/** Adres çubuğundaki yola göre menüde hangi öğenin seçili görüneceği. */
export function activeNavKey(pathname: string): NavKey {
  if (pathname.startsWith('/manage/customers') || pathname.startsWith('/admin/members')) return 'customers';
  if (pathname.startsWith('/manage/orders')) return 'allOrders';
  if (pathname.startsWith('/manage/products') || pathname.startsWith('/admin/products')) return 'products';
  if (pathname.startsWith('/manage/categories')) return 'manageCategories';
  if (pathname.startsWith('/manage') || pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/categor')) return 'categories';
  if (pathname.startsWith('/cart')) return 'cart';
  if (pathname.startsWith('/orders')) return 'orders';
  if (pathname.startsWith('/approvals')) return 'approvals';
  if (pathname.startsWith('/account') || pathname.startsWith('/auth')) return 'account';
  return 'home';
}

/**
 * Sol menü öğeleri. "Hesabım" sağ üstteki avatar menüsünde, "Sepet" avatarın yanındaki sepet hapında;
 * ikisi de sol menüde yok (telefonda alt sekme çubuğunda durur).
 */
export function visibleNavItems(ctx: NavContext): NavItem[] {
  return NAV_ITEMS.filter((i) => !i.visible || (ctx.isSignedIn && i.visible(ctx)));
}
