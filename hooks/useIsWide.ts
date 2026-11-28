import { useWindowDimensions } from 'react-native';

/** Bu genişlikten itibaren (iPad dikey dahil) sol menü + geniş düzen kullanılır. */
export const WIDE_BREAKPOINT = 768;
/** Bu genişlikten itibaren sol menü yazılarıyla birlikte tam genişlikte açılır; altında yalnız ikonlu ray. */
export const FULL_SIDEBAR_BREAKPOINT = 1100;

/** İçerik alanı bu genişliği geçince başlık çubuğu ve tanıtım kutuları tek satıra yerleşir. */
export const ROOMY_WIDTH = 960;

export const SIDEBAR_WIDTH = 248;
export const RAIL_WIDTH = 92;
/** Geniş düzende uygulamayı çevreleyen dış boşluk (tuval kenarı). */
export const FRAME_GUTTER = 12;

export type AppLayout = {
  /** Sol menülü geniş düzen (web, iPad) */
  wide: boolean;
  /** Sol menü yazılarıyla birlikte tam açık */
  fullSidebar: boolean;
  sidebarWidth: number;
  /** Sayfa içeriği için kullanılabilir genişlik (menü ve çerçeve çıkarılmış) */
  contentWidth: number;
};

export function layoutForWidth(width: number): AppLayout {
  const wide = width >= WIDE_BREAKPOINT;
  const fullSidebar = width >= FULL_SIDEBAR_BREAKPOINT;
  const sidebarWidth = wide ? (fullSidebar ? SIDEBAR_WIDTH : RAIL_WIDTH) : 0;
  const contentWidth = wide ? width - sidebarWidth - FRAME_GUTTER * 2 : width;
  return { wide, fullSidebar, sidebarWidth, contentWidth };
}

export function useAppLayout(): AppLayout {
  return layoutForWidth(useWindowDimensions().width);
}

export function useIsWide(): boolean {
  return useAppLayout().wide;
}
