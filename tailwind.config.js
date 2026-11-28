// Renk ve tipografi token'ları constants/theme.ts dosyasından okunur (tek kaynak).
// tailwind.config.js TypeScript içe aktaramadığı için dosya metin olarak ayrıştırılır.
const fs = require('fs');
const path = require('path');

const themeSource = fs.readFileSync(path.join(__dirname, 'constants/theme.ts'), 'utf8');

const tokenBlock = themeSource.match(/export const tokenNames = \[([\s\S]*?)\] as const/)[1];
const tokenNames = [...tokenBlock.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);

const colors = Object.fromEntries(
  tokenNames.map((name) => [name, `rgb(var(--color-${name}) / <alpha-value>)`]),
);

const fontSize = Object.fromEntries(
  [...themeSource.matchAll(/'([a-z]+-[a-z]+)': \{ fontSize: (\d+), lineHeight: (\d+), fontWeight: '(\d+)' \}/g)].map(
    ([, name, size, lineHeight, fontWeight]) => [
      name,
      [`${size}px`, { lineHeight: `${lineHeight}px`, fontWeight }],
    ],
  ),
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
    },
  },
  plugins: [],
};
