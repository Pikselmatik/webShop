import { activeNavKey, visibleNavItems } from '@/components/layout/nav';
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
  });

  it('siparişleri yalnız üyeye, yönetimi yalnız yöneticiye gösterir', () => {
    const keys = (o: { isSignedIn: boolean; isAdmin: boolean }) => visibleNavItems(o).map((i) => i.key);
    expect(keys({ isSignedIn: false, isAdmin: false })).toEqual(['home', 'categories', 'cart', 'account']);
    expect(keys({ isSignedIn: true, isAdmin: false })).toContain('orders');
    expect(keys({ isSignedIn: true, isAdmin: false })).not.toContain('admin');
    expect(keys({ isSignedIn: true, isAdmin: true })).toContain('admin');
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
