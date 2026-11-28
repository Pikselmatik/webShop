import { useState } from 'react';
import { View } from 'react-native';

import { Banner, Button, TextField } from '@/components/ui';
import { customerProfileSchema, fieldErrors, type CustomerProfile, type CustomerProfileInput } from '@/services/validation';

export type ProfileFormProps = {
  initial?: Partial<CustomerProfileInput>;
  submitLabel: string;
  onSubmit: (values: CustomerProfile) => Promise<void>;
};

/** structure.md > Müşteri: zorunlu (ad soyad, telefon, adres, ülke) ve isteğe bağlı alanlar */
export function ProfileForm({ initial, submitLabel, onSubmit }: ProfileFormProps) {
  const [values, setValues] = useState<CustomerProfileInput>({
    full_name: initial?.full_name ?? '',
    phone: initial?.phone ?? '',
    address: initial?.address ?? '',
    country: initial?.country ?? 'Türkiye',
    tax_number: initial?.tax_number ?? '',
    account_code: initial?.account_code ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof CustomerProfileInput) => (text: string) => setValues((v) => ({ ...v, [key]: text }));

  const submit = async () => {
    setFormError(null);
    const parsed = customerProfileSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await onSubmit(parsed.data);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Kaydedilemedi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="gap-4">
      <ProfileFields values={values} errors={errors} onChange={set} />
      {formError ? <Banner tone="error" message={formError} /> : null}
      <Button title={submitLabel} onPress={submit} loading={saving} />
    </View>
  );
}

export function ProfileFields({
  values,
  errors,
  onChange,
}: {
  values: CustomerProfileInput;
  errors: Record<string, string>;
  onChange: (key: keyof CustomerProfileInput) => (text: string) => void;
}) {
  return (
    <View className="gap-4">
      <TextField
        label="Ad ve soyad"
        required
        value={values.full_name}
        onChangeText={onChange('full_name')}
        error={errors.full_name}
        autoComplete="name"
      />
      <TextField
        label="Telefon numarası"
        required
        value={values.phone}
        onChangeText={onChange('phone')}
        error={errors.phone}
        keyboardType="phone-pad"
        autoComplete="tel"
        placeholder="+90 5xx xxx xx xx"
      />
      <TextField
        label="Adres"
        required
        value={values.address}
        onChangeText={onChange('address')}
        error={errors.address}
        multiline
        autoComplete="street-address"
      />
      <TextField label="Ülke" required value={values.country} onChangeText={onChange('country')} error={errors.country} />
      <TextField
        label="Vergi numarası"
        value={values.tax_number ?? ''}
        onChangeText={onChange('tax_number')}
        error={errors.tax_number}
        keyboardType="number-pad"
        helper="İsteğe bağlı"
      />
      <TextField
        label="Cari kimliği"
        value={values.account_code ?? ''}
        onChangeText={onChange('account_code')}
        error={errors.account_code}
        helper="İsteğe bağlı"
      />
    </View>
  );
}
