// eslint-disable-next-line @typescript-eslint/no-require-imports
const tailwindConfig = require('../tailwind.config.js') as { darkMode?: unknown };

describe('tailwind yapılandırması', () => {
  // 'media' modunda NativeWind web'de açılışta kendi colorScheme.set çağrısıyla
  // "Cannot manually set color scheme, as dark mode is type 'media'" hatası fırlatır.
  it("darkMode 'class' olmalı (web koyu tema hatası)", () => {
    expect(tailwindConfig.darkMode).toBe('class');
  });
});
