import AsyncStorage from '@react-native-async-storage/async-storage';
import { vars } from 'nativewind';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme, View } from 'react-native';

import { colors, hexToRgbTriplet, tokenNames, type ColorScheme } from '@/constants/theme';

export type ThemePreference = 'system' | 'light' | 'dark';
export const THEME_PREFERENCES: ThemePreference[] = ['system', 'light', 'dark'];
const STORAGE_KEY = 'webshop.theme.v1';

export function resolveScheme(preference: ThemePreference, system: string | null | undefined): ColorScheme {
  if (preference === 'system') return system === 'dark' ? 'dark' : 'light';
  return preference;
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** Temanın tüm renk token'larını NativeWind CSS değişkenleri olarak üretir (`--color-primary: "51 85 255"`). */
function cssVarsFor(scheme: ColorScheme): Record<string, string> {
  return Object.fromEntries(tokenNames.map((t) => [`--color-${t}`, hexToRgbTriplet(colors[scheme][t])]));
}
const themeStyles = { light: vars(cssVarsFor('light')), dark: vars(cssVarsFor('dark')) };

type ThemeContextValue = {
  preference: ThemePreference;
  scheme: ColorScheme;
  setPreference: (p: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Açık / koyu tema seçimi (Sistem / Açık / Koyu). Seçim cihazda saklanır.
 * Renkler alt ağaçtaki tüm `className` token'ları için CSS değişkenleriyle değiştirilir;
 * className alamayan yerler `useColors()` ile aynı temayı okur.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>('system');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        if (isThemePreference(v)) setPref(v);
      })
      .catch(() => undefined);
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    AsyncStorage.setItem(STORAGE_KEY, p).catch(() => undefined);
  }, []);

  const scheme = resolveScheme(preference, system);
  const value = useMemo(() => ({ preference, scheme, setPreference }), [preference, scheme, setPreference]);

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, themeStyles[scheme]]}>{children}</View>
    </ThemeContext.Provider>
  );
}

/** Sağlayıcı dışında (ör. testlerde) sistem temasına düşer. */
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  const system = useColorScheme();
  return ctx ?? { preference: 'system', scheme: resolveScheme('system', system), setPreference: () => undefined };
}
