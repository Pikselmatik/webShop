// Renk ve tipografi token'ları constants/theme.ts dosyasından okunur (tek kaynak).
// tailwind.config.js TypeScript içe aktaramadığı için dosya metin olarak ayrıştırılır.
const fs = require('fs');
const path = require('path');

const themeSource = fs.readFileSync(path.join(__dirname, 'constants/theme.ts'), 'utf8');

const tokenBlock = themeSource.match(/export const tokenNames = \[([\s\S]*?)\] as const/)[1];
const tokenNames = [...tokenBlock.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);

const colors = Object.fromEntries(
  tokenNames.map((name) => [name, `rgb(var(--color-${name}) / <alpha-value>)`]),
);

// Kalınlık özel font dosyasıyla verilir (fontFamilies); fontWeight eklenmez, yoksa web'de sahte kalınlık oluşur.
const fontSize = Object.fromEntries(
  [...themeSource.matchAll(/'([a-z]+-[a-z]+)': \{ fontSize: (\d+), lineHeight: (\d+), fontWeight: '(\d+)' \}/g)].map(
    ([, name, size, lineHeight]) => [name, [`${size}px`, { lineHeight: `${lineHeight}px` }]],
  ),
);

const fontBlock = themeSource.match(/export const fontFamilies = \{([\s\S]*?)\} as const/)[1];
const fontFamily = Object.fromEntries(
  [...fontBlock.matchAll(/'(\d00)': '([A-Za-z0-9_]+)'/g)].map(([, weight, family]) => [`w${weight}`, [family]]),
);

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'media' web'de NativeWind'in kendi colorScheme.set çağrısını hataya düşürüyor
  // ("Cannot manually set color scheme..."). Koyu tema yine sistem ayarını izler:
  // renkler global.css'teki @media (prefers-color-scheme: dark) değişkenlerinden gelir.
  darkMode: 'class',
  theme: {
    extend: {
      colors,
      fontSize,
      fontFamily,
    },
  },
  plugins: [],
};
