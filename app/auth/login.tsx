import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { PageHeader } from '@/components/layout';
import { Banner, Button, Card, Screen, Text, TextField } from '@/components/ui';
import { signIn } from '@/services/auth';
import { credentialsSchema, fieldErrors } from '@/services/validation';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setFormError(null);
    const parsed = credentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await signIn(parsed.data.email, parsed.data.password);
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Giriş yapılamadı');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View className="mx-auto w-full max-w-md">
        <PageHeader back title="Giriş yap" subtitle="Toptan fiyatlar ve sipariş için hesabınıza girin." />
        <Card variant="outlined" className="gap-4 p-6">
          <TextField
            label="E-posta"
            value={email}
            onChangeText={setEmail}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <TextField
            label="Şifre"
            value={password}
            onChangeText={setPassword}
            error={errors.password}
            secureTextEntry
            autoComplete="password"
            onSubmitEditing={submit}
          />
          {formError ? <Banner tone="error" message={formError} /> : null}
          <Button title="Giriş yap" size="lg" onPress={submit} loading={loading} />
          <Link href="/auth/register" replace className="min-h-12 justify-center self-center">
            <Text variant="label-large" className="text-primary">
              Hesabınız yok mu? Kayıt olun
            </Text>
          </Link>
        </Card>
      </View>
    </Screen>
  );
}
