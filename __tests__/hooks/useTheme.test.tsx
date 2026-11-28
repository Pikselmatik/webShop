import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { nextPreference, ThemeToggle } from '@/components/layout/ThemeToggle';
import { isThemePreference, resolveScheme, ThemeProvider } from '@/hooks/useTheme';

describe('tema seçimi', () => {
  it('sistem tercihinde cihaz ayarını, diğerlerinde seçimi kullanır', () => {
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', 'light')).toBe('light');
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(resolveScheme('light', 'dark')).toBe('light');
  });

  it('kayıtlı değeri doğrular ve sıradaki seçeneğe geçer', () => {
    expect(isThemePreference('dark')).toBe(true);
    expect(isThemePreference('mavi')).toBe(false);
    expect(nextPreference('system')).toBe('light');
    expect(nextPreference('light')).toBe('dark');
    expect(nextPreference('dark')).toBe('system');
  });

  it('seçimi uygular ve cihazda saklar', async () => {
    await render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    );
    expect(screen.getByRole('radio', { name: 'Sistem tema', selected: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Koyu tema' }));
    expect(screen.getByRole('radio', { name: 'Koyu tema', selected: true })).toBeTruthy();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('webshop.theme.v1', 'dark');
  });
});
