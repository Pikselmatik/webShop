import { useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, Card, Chip, Text, TextField } from '@/components/ui';
import { fieldErrors } from '@/services/validation';
import { createStaffAccount, staffFormSchema, type Role, type StaffInput } from '@/services/roles';

/**
 * Yönetim > Üyeler > Personel ekle. Müşteriler kendileri kayıt olur; satış temsilcisi, yönetici ve
 * özel rollerdeki hesaplar yalnız buradan açılır. Kişiye geçici şifreyi iletin; ilk girişten sonra
 * Hesabım'dan değiştirebilir.
 */
export function StaffForm({ roles, onClose, onCreated }: { roles: Role[]; onClose: () => void; onCreated: () => void }) {
  const [values, setValues] = useState<StaffInput>({ full_name: '', email: '', phone: '', password: '', role: roles[0]?.key ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (k: keyof StaffInput) => (v: string) => setValues((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    setFormError(null);
    const parsed = staffFormSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await createStaffAccount(parsed.data);
      onCreated();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Hesap oluşturulamadı');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card variant="filled" className="gap-4 p-6">
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="title-large">Personel hesabı oluştur</Text>
        <Button title="Vazgeç" variant="text" onPress={onClose} />
      </View>
      <Text variant="body-small" className="text-on-surface-variant">
        Müşteriler siteden kendileri kayıt olur. Satış temsilcisi, yönetici veya oluşturduğunuz rollerdeki hesapları buradan
        açın; geçici şifreyi kişiye iletin.
      </Text>
      <View className="flex-row flex-wrap gap-4">
        <TextField label="Ad ve soyad" required onFilled value={values.full_name} onChangeText={set('full_name')} error={errors.full_name} className="min-w-56 flex-1" />
        <TextField label="Telefon" onFilled value={values.phone ?? ''} onChangeText={set('phone')} keyboardType="phone-pad" className="min-w-56 flex-1" />
      </View>
      <View className="flex-row flex-wrap gap-4">
        <TextField
          label="E-posta"
          required
          onFilled
          value={values.email}
          onChangeText={set('email')}
          error={errors.email}
          autoCapitalize="none"
          keyboardType="email-address"
          className="min-w-56 flex-1"
        />
        <TextField
          label="Geçici şifre"
          required
          onFilled
          value={values.password}
          onChangeText={set('password')}
          error={errors.password}
          secureTextEntry
          helper="En az 8 karakter"
          className="min-w-56 flex-1"
        />
      </View>
      <View className="gap-2">
        <Text variant="label-medium" className={errors.role ? 'text-error' : 'text-on-surface-variant'}>
          Rol *
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {roles.map((r) => (
            <Chip key={r.key} onFilled label={r.name} selected={values.role === r.key} onPress={() => set('role')(r.key)} />
          ))}
        </View>
      </View>
      {formError ? <Banner tone="error" message={formError} /> : null}
      <Button title="Hesabı oluştur" icon="person-add" loading={saving} className="self-start" onPress={() => void submit()} />
    </Card>
  );
}
