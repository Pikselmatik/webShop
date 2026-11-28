import { Link, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ProfileFields } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Banner, Button, Card, Screen, Text, TextField } from '@/components/ui';
import { signUp } from '@/services/auth';
import { fieldErrors, registerSchema, type RegisterInput } from '@/services/validation';

export default function RegisterScreen() {
  const [values, setValues] = useState<RegisterInput>({
    email: '',
    password: '',
    full_name: '',
    phone: '',
    address: '',
    country: 'Türkiye',
    tax_number: '',
    account_code: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (key: keyof RegisterInput) => (text: string) => setValues((v) => ({ ...v, [key]: text }));

  const submit = async () => {
    setFormError(null);
    const parsed = registerSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const { session } = await signUp(values);
      if (session) router.replace('/account');
      else
        setInfo(
          'Kaydınız alındı. E-postanıza gelen bağlantıyla adresinizi doğrulayın. Üyeliğiniz yönetici onayından sonra fiyatları görüp sipariş verebilirsiniz.',
        );
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Kayıt yapılamadı');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <View className="mx-auto w-full max-w-xl">
        <PageHeader back title="Kayıt ol" subtitle="Yönetici onayından sonra fiyatları görüp sipariş verebilirsiniz." />
        <Card variant="outlined" className="gap-4 p-6">
          <Text variant="body-medium" className="text-on-surface-variant">
            * ile işaretli alanlar zorunludur.
          </Text>
          <TextField
            label="E-posta"
            required
            value={values.email}
            onChangeText={set('email')}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <TextField
            label="Şifre"
            required
            value={values.password}
            onChangeText={set('password')}
            error={errors.password}
            secureTextEntry
            autoComplete="new-password"
            helper="En az 8 karakter"
          />
          <ProfileFields values={values} errors={errors} onChange={(k) => set(k)} />
          {formError ? <Banner tone="error" message={formError} /> : null}
          {info ? <Banner tone="success" message={info} /> : null}
          <Button title="Kayıt ol" size="lg" onPress={submit} loading={loading} disabled={!!info} />
          <Link href="/auth/login" replace className="min-h-12 justify-center self-center">
            <Text variant="label-large" className="text-primary">
              Zaten üye misiniz? Giriş yapın
            </Text>
          </Link>
        </Card>
      </View>
    </Screen>
  );
}
