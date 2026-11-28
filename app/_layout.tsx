import '../global.css';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { colors } from '@/constants/theme';
import { CartProvider } from '@/hooks/useCart';
import { SessionProvider } from '@/hooks/useSession';

export default function RootLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const c = colors[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: c.primary,
      background: c.background,
      card: c['surface-container'],
      text: c['on-surface'],
      border: c['outline-variant'],
      notification: c.error,
    },
  };

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <CartProvider>
          <ThemeProvider value={navTheme}>
            <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
            <Stack screenOptions={{ headerTintColor: c['on-surface'], headerBackTitle: 'Geri' }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="product/[slug]" options={{ title: 'Ürün' }} />
              <Stack.Screen name="category/[slug]" options={{ title: 'Kategori' }} />
              <Stack.Screen name="auth/login" options={{ title: 'Giriş yap' }} />
              <Stack.Screen name="auth/register" options={{ title: 'Kayıt ol' }} />
              <Stack.Screen name="orders/index" options={{ title: 'Siparişlerim' }} />
              <Stack.Screen name="orders/[id]" options={{ title: 'Sipariş detayı' }} />
            </Stack>
          </ThemeProvider>
        </CartProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
