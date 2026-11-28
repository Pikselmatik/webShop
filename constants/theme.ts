/**
 * Material Design 3 renk token'ları, elevation ve tipografi ölçekleri.
 *
 * Bu dosya token'ların tek kaynağıdır. Aynı değerler NativeWind için `global.css`
 * içinde CSS değişkeni olarak tanımlıdır; `__tests__/theme.test.ts` ikisinin
 * eşleştiğini doğrular. Bileşenlerde renkleri className ile kullanın
 * (`bg-primary`, `text-on-surface`); bu nesneyi yalnızca className alamayan
 * yerlerde (ikon rengi, navigasyon teması) kullanın.
 */
export const tokenNames = [
  'primary',
  'on-primary',
  'primary-container',
  'on-primary-container',
  'secondary',
  'on-secondary',
  'secondary-container',
  'on-secondary-container',
  'tertiary',
  'on-tertiary',
  'tertiary-container',
  'on-tertiary-container',
  'error',
  'on-error',
  'error-container',
  'on-error-container',
  'background',
  'on-background',
  'surface',
  'on-surface',
  'surface-variant',
  'on-surface-variant',
  'surface-container-lowest',
  'surface-container-low',
  'surface-container',
  'surface-container-high',
  'surface-container-highest',
  'outline',
  'outline-variant',
  'inverse-surface',
  'inverse-on-surface',
] as const;

export type ColorToken = (typeof tokenNames)[number];
export type ColorScheme = 'light' | 'dark';

export const colors: Record<ColorScheme, Record<ColorToken, string>> = {
  light: {
    primary: '#3B5BA9',
    'on-primary': '#FFFFFF',
    'primary-container': '#DAE2FF',
    'on-primary-container': '#001A43',
    secondary: '#575E71',
    'on-secondary': '#FFFFFF',
    'secondary-container': '#DBE2F9',
    'on-secondary-container': '#141B2C',
    tertiary: '#006A60',
    'on-tertiary': '#FFFFFF',
    'tertiary-container': '#9EF2E4',
    'on-tertiary-container': '#00201C',
    error: '#BA1A1A',
    'on-error': '#FFFFFF',
    'error-container': '#FFDAD6',
    'on-error-container': '#410002',
    background: '#FAF9FF',
    'on-background': '#1A1B21',
    surface: '#FAF9FF',
    'on-surface': '#1A1B21',
    'surface-variant': '#E1E2EC',
    'on-surface-variant': '#44464F',
    'surface-container-lowest': '#FFFFFF',
    'surface-container-low': '#F4F3FA',
    'surface-container': '#EEEDF4',
    'surface-container-high': '#E8E7EF',
    'surface-container-highest': '#E2E2E9',
    outline: '#757780',
    'outline-variant': '#C5C6D0',
    'inverse-surface': '#2F3036',
    'inverse-on-surface': '#F1F0F7',
  },
  dark: {
    primary: '#B1C5FF',
    'on-primary': '#002C6E',
    'primary-container': '#1F428F',
    'on-primary-container': '#DAE2FF',
    secondary: '#BFC6DC',
    'on-secondary': '#293041',
    'secondary-container': '#3F4759',
    'on-secondary-container': '#DBE2F9',
    tertiary: '#82D5C8',
    'on-tertiary': '#003731',
    'tertiary-container': '#005048',
    'on-tertiary-container': '#9EF2E4',
    error: '#FFB4AB',
    'on-error': '#690005',
    'error-container': '#93000A',
    'on-error-container': '#FFDAD6',
    background: '#121318',
    'on-background': '#E2E2E9',
    surface: '#121318',
    'on-surface': '#E2E2E9',
    'surface-variant': '#44464F',
    'on-surface-variant': '#C5C6D0',
    'surface-container-lowest': '#0C0E13',
    'surface-container-low': '#1A1B21',
    'surface-container': '#1E1F25',
    'surface-container-high': '#282A2F',
    'surface-container-highest': '#33353A',
    outline: '#8F9099',
    'outline-variant': '#44464F',
    'inverse-surface': '#E2E2E9',
    'inverse-on-surface': '#2F3036',
  },
};

/** M3 elevation seviyeleri (dp). Gölge yerine yüzey tonu ile birlikte kullanılır. */
export const elevation = {
  level0: 0,
  level1: 1,
  level2: 3,
  level3: 6,
  level4: 8,
  level5: 12,
} as const;

/** M3 tipografi ölçeği: [fontSize, lineHeight, fontWeight] */
export const typography = {
  'display-small': { fontSize: 36, lineHeight: 44, fontWeight: '400' },
  'headline-large': { fontSize: 32, lineHeight: 40, fontWeight: '400' },
  'headline-medium': { fontSize: 28, lineHeight: 36, fontWeight: '400' },
  'headline-small': { fontSize: 24, lineHeight: 32, fontWeight: '400' },
  'title-large': { fontSize: 22, lineHeight: 28, fontWeight: '500' },
  'title-medium': { fontSize: 16, lineHeight: 24, fontWeight: '500' },
  'title-small': { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  'body-large': { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  'body-medium': { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  'body-small': { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  'label-large': { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  'label-medium': { fontSize: 12, lineHeight: 16, fontWeight: '500' },
  'label-small': { fontSize: 11, lineHeight: 16, fontWeight: '500' },
} as const;

export function hexToRgbTriplet(hex: string): string {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}
