import { router, Stack } from 'expo-router';

import { Button, EmptyState } from '@/components/ui';

export default function NotFound() {
  return (
    <>
      <Stack.Screen options={{ title: 'Sayfa bulunamadı' }} />
      <EmptyState
        icon="error-outline"
        title="Aradığınız sayfa bulunamadı"
        action={<Button title="Mağazaya dön" variant="dark" onPress={() => router.replace('/')} />}
      />
    </>
  );
}
