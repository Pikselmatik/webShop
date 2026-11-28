import type { ReactNode } from 'react';
import { View } from 'react-native';

import { FRAME_GUTTER, useAppLayout } from '@/hooks/useIsWide';

import { Sidebar } from './Sidebar';

/**
 * Geniş ekranda (web, iPad) uygulamanın çerçevesi: gri tuval üzerinde, köşeleri yuvarlatılmış
 * beyaz panel; solda menü, sağda sayfalar. Dar ekranda sayfalar doğrudan tam ekran çizilir.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { wide, fullSidebar, sidebarWidth } = useAppLayout();
  if (!wide) return <View className="flex-1 bg-surface">{children}</View>;
  return (
    <View className="flex-1 bg-background" style={{ padding: FRAME_GUTTER }}>
      <View className="flex-1 flex-row overflow-hidden rounded-[32px] bg-surface">
        <Sidebar compact={!fullSidebar} width={sidebarWidth} />
        <View className="flex-1">{children}</View>
      </View>
    </View>
  );
}
