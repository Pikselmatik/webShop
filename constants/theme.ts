/**
 * Tasarım token'ları: Material Design 3 rol adları + modern "bento" e-ticaret görünümü.
 *
 * Görsel dil: açık gri tuval (`background`) üzerinde beyaz yüzeyler (`surface`),
 * canlı mavi vurgu (`primary`), koyu "mürekkep" seçili durumlar (`inverse-surface`)
 * ve kampanya / kategori kutuları için pastel tonlar (`promo-*`).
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
  'promo-sky',
  'promo-mint',
  'promo-butter',
  'promo-peach',
  'promo-lilac',
  'on-promo',
  'chart-1',
] as const;

export type ColorToken = (typeof tokenNames)[number];
export type ColorScheme = 'light' | 'dark';

export const colors: Record<ColorScheme, Record<ColorToken, string>> = {
  light: {
    primary: '#3355FF',
    'on-primary': '#FFFFFF',
    'primary-container': '#E5EAFF',
    'on-primary-container': '#0B1A66',
    secondary: '#1C1D22',
    'on-secondary': '#FFFFFF',
    'secondary-container': '#EEF0F4',
    'on-secondary-container': '#1C1D22',
    tertiary: '#E8553D',
    'on-tertiary': '#FFFFFF',
    'tertiary-container': '#FFE4DC',
    'on-tertiary-container': '#5A1608',
    error: '#D92D20',
    'on-error': '#FFFFFF',
    'error-container': '#FEE4E2',
    'on-error-container': '#7A1A12',
    background: '#EEF0F3',
    'on-background': '#121317',
    surface: '#FFFFFF',
    'on-surface': '#121317',
    'surface-variant': '#F1F2F5',
    'on-surface-variant': '#646876',
    'surface-container-lowest': '#FFFFFF',
    'surface-container-low': '#F6F7F9',
    'surface-container': '#F0F1F4',
    'surface-container-high': '#E9EBEF',
    'surface-container-highest': '#E2E4E9',
    outline: '#9A9EAA',
    'outline-variant': '#E6E8EC',
    'inverse-surface': '#16171B',
    'inverse-on-surface': '#FFFFFF',
    'promo-sky': '#DCEBFF',
    'promo-mint': '#DCF3E4',
    'promo-butter': '#FFF0BF',
    'promo-peach': '#FFE3D6',
    'promo-lilac': '#ECE5FF',
    'on-promo': '#16171B',
    // Grafik işaretleri (çubuk vb.); dataviz doğrulayıcısından geçmiş tonlar
    'chart-1': '#3355FF',
  },
  dark: {
    primary: '#8DA2FF',
    'on-primary': '#0A1A6B',
    'primary-container': '#26368F',
    'on-primary-container': '#E5EAFF',
    secondary: '#EDEEF2',
    'on-secondary': '#16171B',
    'secondary-container': '#26282E',
    'on-secondary-container': '#EDEEF2',
    tertiary: '#FF8A73',
    'on-tertiary': '#4A1206',
    'tertiary-container': '#5C2416',
    'on-tertiary-container': '#FFE4DC',
    error: '#FF8A80',
    'on-error': '#5C0A05',
    'error-container': '#7A1A12',
    'on-error-container': '#FEE4E2',
    background: '#08090B',
    'on-background': '#ECEDF1',
    surface: '#121317',
    'on-surface': '#ECEDF1',
    'surface-variant': '#1D1F24',
    'on-surface-variant': '#A2A6B3',
    'surface-container-lowest': '#0C0D10',
    'surface-container-low': '#191A1F',
    'surface-container': '#1E2026',
    'surface-container-high': '#26282E',
    'surface-container-highest': '#2F3138',
    outline: '#6E7280',
    'outline-variant': '#2A2C33',
    'inverse-surface': '#ECEDF1',
    'inverse-on-surface': '#16171B',
    'promo-sky': '#16263D',
    'promo-mint': '#12301F',
    'promo-butter': '#352C10',
    'promo-peach': '#3A2016',
    'promo-lilac': '#261F40',
    'on-promo': '#ECEDF1',
    'chart-1': '#7B93FF',
  },
};

/** Kampanya / kategori kutularında sırayla kullanılan pastel tonlar. */
export const promoTones = ['promo-sky', 'promo-mint', 'promo-butter', 'promo-peach', 'promo-lilac'] as const;
export type PromoTone = (typeof promoTones)[number];

/** Elevation seviyeleri (dp). Gölge yerine çoğunlukla yüzey tonu ile birlikte kullanılır. */
export const elevation = {
  level0: 0,
  level1: 1,
  level2: 3,
  level3: 6,
  level4: 8,
  level5: 12,
} as const;

/**
 * Yazı tipi: Plus Jakarta Sans (her ağırlık ayrı dosya olarak yüklenir).
 * Özel fontlarda kalınlık `fontWeight` ile değil doğru dosya seçilerek verilir;
 * aksi hâlde web'de tarayıcı sahte kalınlık üretir. `Text` bileşeni bunu otomatik yapar.
 */
export const fontFamilies = {
  '400': 'PlusJakartaSans_400Regular',
  '500': 'PlusJakartaSans_500Medium',
  '600': 'PlusJakartaSans_600SemiBold',
  '700': 'PlusJakartaSans_700Bold',
  '800': 'PlusJakartaSans_800ExtraBold',
} as const;

/** Tipografi ölçeği: [fontSize, lineHeight, fontWeight] */
export const typography = {
  'display-large': { fontSize: 48, lineHeight: 56, fontWeight: '800' },
  'display-small': { fontSize: 36, lineHeight: 44, fontWeight: '800' },
  'headline-large': { fontSize: 32, lineHeight: 40, fontWeight: '700' },
  'headline-medium': { fontSize: 28, lineHeight: 36, fontWeight: '700' },
  'headline-small': { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  'title-large': { fontSize: 20, lineHeight: 28, fontWeight: '700' },
  'title-medium': { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  'title-small': { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  'body-large': { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  'body-medium': { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  'body-small': { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  'label-large': { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  'label-medium': { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  'label-small': { fontSize: 11, lineHeight: 16, fontWeight: '600' },
} as const;

export type TypographyVariant = keyof typeof typography;

export function hexToRgbTriplet(hex: string): string {
  const value = hex.replace('#', '');
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}
