import type { ReactNode } from 'react';
import '../global.css';

import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppShell, sceneStyle } from '@/components/layout';
import { colors } from '@/constants/theme';
import { CartProvider } from '@/hooks/useCart';
import { SessionProvider, useSession } from '@/hooks/useSession';
import { ThemeProvider as AppThemeProvider, useTheme } from '@/hooks/useTheme';

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <RootNavigation />
    </AppThemeProvider>
  );
}

function RootNavigation() {
  const { scheme } = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const c = colors[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: c.primary,
      background: c.surface,
      card: c.surface,
      text: c['on-surface'],
      border: c['outline-variant'],
      notification: c.tertiary,
    },
  };

  // Fontlar yüklenene kadar (genelde birkaç yüz ms) boş ekran; hata olursa sistem fontuyla devam edilir.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <UserCart>
          <ThemeProvider value={navTheme}>
            <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
            <AppShell>
              {/* Başlıklar sayfaların içindeki PageHeader ile çizilir; title web sekme adı içindir. */}
              <Stack screenOptions={{ headerShown: false, contentStyle: sceneStyle(c) }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="product/[slug]" options={{ title: 'Ürün' }} />
                <Stack.Screen name="category/[slug]" options={{ title: 'Kategori' }} />
                <Stack.Screen name="auth/login" options={{ title: 'Giriş yap' }} />
                <Stack.Screen name="auth/register" options={{ title: 'Kayıt ol' }} />
                <Stack.Screen name="orders/index" options={{ title: 'Siparişlerim' }} />
                <Stack.Screen name="orders/[id]" options={{ title: 'Sipariş detayı' }} />
                <Stack.Screen name="admin/products/[id]" options={{ title: 'Ürün' }} />
                <Stack.Screen name="admin/members/[id]" options={{ title: 'Kullanıcı' }} />
                <Stack.Screen name="manage/customers" options={{ title: 'Müşteriler' }} />
                <Stack.Screen name="manage/orders" options={{ title: 'Siparişler' }} />
                <Stack.Screen name="manage/products" options={{ title: 'Ürünler' }} />
                <Stack.Screen name="manage/categories" options={{ title: 'Kategoriler' }} />
                <Stack.Screen name="manage/data" options={{ title: 'Excel ile aktarım' }} />
              </Stack>
            </AppShell>
          </ThemeProvider>
        </UserCart>
      </SessionProvider>
    </SafeAreaProvider>
  );
}

/** Sepet oturumdaki kullanıcıya bağlıdır: kullanıcı değişince önceki kişinin sepeti görünmez. */
function UserCart({ children }: { children: ReactNode }) {
  const { session } = useSession();
  return <CartProvider userId={session?.user.id ?? null}>{children}</CartProvider>;
}
