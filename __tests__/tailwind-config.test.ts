// eslint-disable-next-line @typescript-eslint/no-require-imports
const tailwindConfig = require('../tailwind.config.js') as {
  darkMode?: unknown;
  theme: { extend: { fontFamily: Record<string, string[]>; fontSize: Record<string, [string, Record<string, string>]> } };
};

describe('tailwind yapılandırması', () => {
  // 'media' modunda NativeWind web'de açılışta kendi colorScheme.set çağrısıyla
  // "Cannot manually set color scheme, as dark mode is type 'media'" hatası fırlatır.
  it("darkMode 'class' olmalı (web koyu tema hatası)", () => {
    expect(tailwindConfig.darkMode).toBe('class');
  });

  // Özel fontlarda kalınlık dosya seçimiyle verilir; fontWeight de verilirse web'de sahte kalınlık oluşur.
  it('her kalınlık için ayrı font ailesi tanımlı, yazı boyutlarında fontWeight yok', () => {
    const { fontFamily, fontSize } = tailwindConfig.theme.extend;
    expect(Object.keys(fontFamily).sort()).toEqual(['w400', 'w500', 'w600', 'w700', 'w800']);
    expect(fontFamily.w700).toEqual(['PlusJakartaSans_700Bold']);
    expect(Object.keys(fontSize)).toContain('display-large');
    for (const [, opts] of Object.values(fontSize)) expect(opts).not.toHaveProperty('fontWeight');
  });
});
