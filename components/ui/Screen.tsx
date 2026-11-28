import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useIsWide } from '@/hooks/useIsWide';

import { cn } from './cn';

export type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  className?: string;
};

/**
 * Sayfa iskeleti: güvenli alan + `max-w-6xl mx-auto` ortalama.
 * Geniş düzende sayfa, AppShell'in beyaz panelinin içinde şeffaf arka planla durur.
 */
export function Screen({ children, scroll = true, edges = ['top'], className }: ScreenProps) {
  const wide = useIsWide();
  const content = (
    <View className={cn('mx-auto w-full max-w-6xl flex-1 pb-10', wide ? 'px-8 pt-6' : 'px-4 pt-3', className)}>
      {children}
    </View>
  );
  return (
    <SafeAreaView edges={wide ? [] : edges} className={cn('flex-1', wide ? 'bg-transparent' : 'bg-surface')}>
      {scroll ? (
        <ScrollView contentContainerClassName="flex-grow" keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}
