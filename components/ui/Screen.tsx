import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { cn } from './cn';

export type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  className?: string;
};

/** Sayfa iskeleti: güvenli alan + geniş ekranlarda `max-w-5xl mx-auto` ortalama. */
export function Screen({ children, scroll = true, edges = ['top'], className }: ScreenProps) {
  const content = <View className={cn('w-full max-w-5xl mx-auto flex-1 px-4 py-4', className)}>{children}</View>;
  return (
    <SafeAreaView edges={edges} className="flex-1 bg-background">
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
