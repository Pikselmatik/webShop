import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

import { cn, IconButton, Text } from '@/components/ui';
import { useColors } from '@/hooks/useColors';
import { THEME_PREFERENCES, useTheme, type ThemePreference } from '@/hooks/useTheme';

type Icon = ComponentProps<typeof MaterialIcons>['name'];

export const themeLabels: Record<ThemePreference, string> = { system: 'Sistem', light: 'Açık', dark: 'Koyu' };
const themeIcons: Record<ThemePreference, Icon> = { system: 'brightness-auto', light: 'light-mode', dark: 'dark-mode' };

export function nextPreference(p: ThemePreference): ThemePreference {
  const i = THEME_PREFERENCES.indexOf(p);
  return THEME_PREFERENCES[(i + 1) % THEME_PREFERENCES.length] ?? 'system';
}

/** Sistem / Açık / Koyu tema seçici. `compact`: tek ikon, her basışta sıradakine geçer. */
export function ThemeToggle({ compact, className }: { compact?: boolean; className?: string }) {
  const c = useColors();
  const { preference, setPreference } = useTheme();

  if (compact) {
    return (
      <IconButton
        icon={themeIcons[preference]}
        accessibilityLabel={`Tema: ${themeLabels[preference]}. Değiştir`}
        onPress={() => setPreference(nextPreference(preference))}
      />
    );
  }

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Tema"
      className={cn('flex-row rounded-full bg-surface-container-low p-1', className)}
    >
      {THEME_PREFERENCES.map((p) => {
        const selected = preference === p;
        return (
          <Pressable
            key={p}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${themeLabels[p]} tema`}
            onPress={() => setPreference(p)}
            className={cn(
              'min-h-10 flex-1 flex-row items-center justify-center gap-1.5 rounded-full px-3',
              selected ? 'bg-surface shadow-sm shadow-black/10' : 'active:bg-surface-container-high',
            )}
          >
            <MaterialIcons name={themeIcons[p]} size={16} color={selected ? c['on-surface'] : c['on-surface-variant']} />
            <Text variant="label-medium" className={selected ? 'text-on-surface' : 'text-on-surface-variant'}>
              {themeLabels[p]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
