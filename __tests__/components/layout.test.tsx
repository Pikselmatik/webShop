import { activeNavKey, canSeeAdminArea, visibleNavItems } from '@/components/layout/nav';
import { sceneStyle } from '@/components/layout/sceneStyle';
import { colors } from '@/constants/theme';
import { layoutForWidth, RAIL_WIDTH, SIDEBAR_WIDTH } from '@/hooks/useIsWide';

describe('layoutForWidth', () => {
  it('telefonda menüsüz tam genişlik', () => {
    expect(layoutForWidth(390)).toEqual({ wide: false, fullSidebar: false, sidebarWidth: 0, contentWidth: 390 });
  });

  it('iPad dikeyde ikonlu ray, iPad yatay ve web’de tam menü', () => {
    const ipadPortrait = layoutForWidth(820);
    expect(ipadPortrait.wide).toBe(true);
    expect(ipadPortrait.fullSidebar).toBe(false);
    expect(ipadPortrait.sidebarWidth).toBe(RAIL_WIDTH);

    const web = layoutForWidth(1440);
    expect(web.fullSidebar).toBe(true);
    expect(web.sidebarWidth).toBe(SIDEBAR_WIDTH);
    expect(web.contentWidth).toBeLessThan(1440 - SIDEBAR_WIDTH);
  });
});

describe('menü', () => {
  it('adrese göre seçili öğeyi bulur', () => {
    expect(activeNavKey('/')).toBe('home');
    expect(activeNavKey('/product/kalem')).toBe('home');
    expect(activeNavKey('/categories')).toBe('categories');
    expect(activeNavKey('/category/kirtasiye')).toBe('categories');
    expect(activeNavKey('/orders/abc')).toBe('orders');
    expect(activeNavKey('/auth/login')).toBe('account');
    expect(activeNavKey('/admin')).toBe('admin');
    expect(activeNavKey('/approvals')).toBe('approvals');
    expect(activeNavKey('/manage/customers')).toBe('customers');
    expect(activeNavKey('/admin/members/u1')).toBe('customers');
    expect(activeNavKey('/manage/orders')).toBe('allOrders');
    expect(activeNavKey('/manage/products')).toBe('products');
    expect(activeNavKey('/admin/products/new')).toBe('products');
    expect(activeNavKey('/manage/categories')).toBe('manageCategories');
    expect(activeNavKey('/manage/data')).toBe('admin');
  });

  it('menü öğelerini izinlere göre gösterir; Hesabım ve Sepet sol menüde yok', () => {
    const keys = (isSignedIn: boolean, perms: string[]) =>
      visibleNavItems({ isSignedIn, can: (p) => perms.includes(p) }).map((i) => i.key);
    expect(keys(false, [])).toEqual(['home', 'categories']);
    expect(keys(true, ['prices.view', 'orders.place_own'])).toEqual(['home', 'categories', 'orders']);
    expect(keys(true, ['orders.update_status'])).toContain('approvals');
    expect(keys(true, ['orders.update_status'])).not.toContain('admin');
    expect(keys(true, ['catalog.manage'])).toEqual(['home', 'categories', 'orders', 'products', 'manageCategories']);
    expect(keys(true, ['members.approve'])).toContain('customers');
    expect(keys(true, ['members.approve'])).not.toContain('admin');
    const admin = visibleNavItems({ isSignedIn: true, can: () => true, isAdmin: true });
    expect(admin.map((i) => i.key)).toEqual(['home', 'categories', 'customers', 'allOrders', 'products', 'manageCategories', 'admin']);
    expect(admin.filter((i) => i.section === 'manage').map((i) => i.label)).toEqual([
      'Müşteriler',
      'Siparişler',
      'Ürünler',
      'Kategoriler',
      'Panel ve personel',
    ]);
  });

  it('yönetim alanına herhangi bir yönetim izniyle girilir', () => {
    expect(canSeeAdminArea((p) => p === 'members.approve')).toBe(true);
    expect(canSeeAdminArea((p) => p === 'prices.view')).toBe(false);
    expect(canSeeAdminArea(() => false, true)).toBe(true);
  });
});

describe('sceneStyle', () => {
  // Hata: şeffaf arka planda menüden sayfa değiştirince önceki sayfalar alttan görünüyordu.
  it('ekran arka planı her iki temada da opak', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const { backgroundColor } = sceneStyle(colors[scheme]);
      expect(backgroundColor).toMatch(/^#[0-9A-F]{6}$/i);
      expect(backgroundColor).not.toBe('transparent');
    }
  });
});
