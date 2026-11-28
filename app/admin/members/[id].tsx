import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { OrderStatusChip, ProfileFields } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Avatar, Banner, Button, Card, EmptyState, Loading, Pill, PressableCard, Screen, Text, TextField } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useSession } from '@/hooks/useSession';
import { getMember, getMemberEmail, listSalesReps, roleLabel, updateCustomerCard } from '@/services/admin';
import { formatDate, formatPrice } from '@/services/format';
import { listOrders } from '@/services/orders';
import { approvalStatusLabels, type Profile } from '@/services/profile';
import { listRoles } from '@/services/roles';
import { fieldErrors, customerProfileSchema, type CustomerProfileInput } from '@/services/validation';

const statusTone = { pending: 'warning', approved: 'success', rejected: 'danger' } as const;

/** Kullanıcı detay sayfası: herkes için kullanıcı bilgileri, müşteriyse müşteri kartı ve siparişleri. */
export default function MemberDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { can, loading, profile: me } = useSession();
  const member = useAsync(() => getMember(id), [id]);
  const email = useAsync(() => getMemberEmail(id).catch(() => null), [id]);
  const roles = useAsync(listRoles, []);
  const roleNames = useMemo(() => Object.fromEntries((roles.data ?? []).map((r) => [r.key, r.name])), [roles.data]);

  if ((loading && !me) || member.loading) return <Loading />;
  if (!can('members.view')) return <Redirect href="/" />;
  const u = member.data;
  if (!u) return <EmptyState icon="person-off" title="Kullanıcı bulunamadı" />;
  const isCustomer = u.role === 'customer';

  return (
    <Screen>
      <PageHeader title={u.full_name || 'İsimsiz üye'} subtitle="Kullanıcı detayı" back />
      <View className="gap-4">
        <Card variant="promo-lilac" className="flex-row flex-wrap items-center gap-4 p-6">
          <Avatar name={u.full_name} size={64} onTint />
          <View className="min-w-48 flex-1 gap-1">
            <Text variant="title-large" className="text-on-promo">
              {u.full_name || 'İsimsiz üye'}
            </Text>
            <Text variant="body-medium" className="text-on-promo/70">
              {email.data ?? '—'}
            </Text>
          </View>
          <View className="flex-row flex-wrap gap-2">
            <Pill label={roleLabel(u.role, roleNames)} tone="surface" />
            {isCustomer ? <Pill label={approvalStatusLabels[u.approval_status]} tone={statusTone[u.approval_status]} /> : null}
          </View>
        </Card>

        <Card variant="outlined" className="gap-3 p-6">
          <Text variant="title-large">Kullanıcı bilgileri</Text>
          <Info label="Rol" value={roleLabel(u.role, roleNames)} />
          <Info label="E-posta" value={email.data} />
          <Info label="Telefon" value={u.phone} />
          <Info label="Kayıt tarihi" value={formatDate(u.created_at)} />
          {u.approved_at ? <Info label={isCustomer ? 'Onay tarihi' : 'Hesap açılışı'} value={formatDate(u.approved_at)} /> : null}
        </Card>

        {isCustomer ? <CustomerCard member={u} canEdit={can('members.manage')} onSaved={member.reload} /> : null}
        {isCustomer ? <CustomerOrders customerId={u.id} /> : null}
      </View>
    </Screen>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <View className="flex-row flex-wrap gap-x-4 gap-y-1">
      <Text variant="label-large" className="w-40 text-on-surface-variant">
        {label}
      </Text>
      <Text variant="body-large" className="min-w-48 flex-1">
        {value?.trim() ? value : '—'}
      </Text>
    </View>
  );
}

/** Müşteri kartı: cari (müşteri kodu), vergi, adres ve temsilci bilgileri; üye yöneticisi düzenleyebilir. */
function CustomerCard({ member: u, canEdit, onSaved }: { member: Profile; canEdit: boolean; onSaved: () => void }) {
  const reps = useAsync(listSalesReps, []);
  const rep = reps.data?.find((r) => r.id === u.sales_rep_id);
  const [editing, setEditing] = useState(false);

  return (
    <Card variant="filled" className="gap-3 p-6">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <Text variant="title-large">Müşteri kartı</Text>
        {canEdit && !editing ? <Button title="Düzenle" icon="edit" variant="tonal" onPress={() => setEditing(true)} /> : null}
      </View>
      {editing ? (
        <CustomerCardForm
          member={u}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            onSaved();
          }}
        />
      ) : (
        <>
          <Info label="Müşteri kodu" value={u.account_code} />
          <Info label="Vergi numarası" value={u.tax_number} />
          <Info label="Vergi dairesi" value={u.tax_office} />
          <Info label="Adres" value={u.address} />
          <Info label="Ülke" value={u.country} />
          <Info label="Telefon" value={u.phone} />
          <Info label="Satış temsilcisi" value={u.sales_rep_id ? (rep?.full_name ?? '…') : 'Atanmamış'} />
          <Info label="Onay durumu" value={approvalStatusLabels[u.approval_status]} />
        </>
      )}
    </Card>
  );
}

function CustomerCardForm({ member: u, onCancel, onSaved }: { member: Profile; onCancel: () => void; onSaved: () => void }) {
  const [values, setValues] = useState<CustomerProfileInput>({
    full_name: u.full_name,
    phone: u.phone,
    address: u.address,
    country: u.country,
    tax_number: u.tax_number ?? '',
    tax_office: u.tax_office ?? '',
  });
  const [code, setCode] = useState(u.account_code ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (key: keyof CustomerProfileInput) => (text: string) => setValues((v) => ({ ...v, [key]: text }));

  const save = async () => {
    setFormError(null);
    const parsed = customerProfileSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      await updateCustomerCard(u.id, { ...values, account_code: code });
      onSaved();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Kaydedilemedi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="gap-4">
      <TextField label="Müşteri kodu" required onFilled value={code} onChangeText={setCode} helper="Her müşteride benzersiz" />
      <ProfileFields values={values} errors={errors} onChange={set} />
      {formError ? <Banner tone="error" message={formError} /> : null}
      <View className="flex-row flex-wrap gap-3">
        <Button title="Kaydet" icon="check" onPress={save} loading={saving} />
        <Button title="Vazgeç" variant="text" onPress={onCancel} />
      </View>
    </View>
  );
}

function CustomerOrders({ customerId }: { customerId: string }) {
  const orders = useAsync(() => listOrders({ customerId, pageSize: 10 }), [customerId]);
  return (
    <Card variant="outlined" className="gap-3 p-6">
      <Text variant="title-large">Son siparişler</Text>
      {orders.loading ? <Loading /> : null}
      {orders.error ? <Banner tone="error" message={orders.error.message} /> : null}
      {orders.data?.items.length === 0 ? (
        <Text variant="body-medium" className="text-on-surface-variant">
          Henüz sipariş yok.
        </Text>
      ) : null}
      {orders.data?.items.map((o) => (
        <PressableCard
          key={o.id}
          variant="filled"
          accessibilityLabel="Sipariş detayı"
          onPress={() => router.push(`/orders/${o.id}`)}
          className="flex-row flex-wrap items-center gap-3 p-4"
        >
          <View className="min-w-40 flex-1">
            <Text variant="title-small">{formatDate(o.created_at)}</Text>
            <Text variant="body-small" className="text-on-surface-variant">
              #{o.id.slice(0, 8)}
            </Text>
          </View>
          <Text variant="title-small">{formatPrice(o.total, o.currency)}</Text>
          <OrderStatusChip status={o.status} />
        </PressableCard>
      ))}
      {orders.data && orders.data.total > orders.data.items.length ? (
        <Text variant="body-small" className="text-on-surface-variant">
          Toplam {orders.data.total} sipariş; son 10 gösteriliyor.
        </Text>
      ) : null}
    </Card>
  );
}
