import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ProfileForm } from '@/components/features';
import { PageHeader, ThemeToggle } from '@/components/layout';
import { Avatar, Banner, Button, Card, Loading, Pill, Screen, Text } from '@/components/ui';
import { useSession } from '@/hooks/useSession';
import { useSubscription } from '@/hooks/useSubscription';
import { listMyCustomers, updateMyProfile } from '@/services/profile';
import { useAsync } from '@/hooks/useAsync';

export default function AccountScreen() {
  const { session, profile, loading, isAdmin, isSalesRep, isApproved, profileComplete, refreshProfile, signOut } = useSession();
  const subscription = useSubscription();
  const [saved, setSaved] = useState(false);

  if (loading) return <Loading />;

  if (!session) {
    return (
      <Screen>
        <PageHeader title="Hesabım" />
        <Card variant="promo-butter" className="max-w-xl gap-4 p-6">
          <Text variant="headline-small" className="text-on-promo">
            Toptan fiyatlar üyelere özel
          </Text>
          <Text variant="body-large" className="text-on-promo/80">
            Fiyatları görmek ve sipariş verebilmek için üye girişi yapın ya da yeni hesap oluşturun.
          </Text>
          <View className="flex-row flex-wrap gap-3">
            <Button title="Giriş yap" variant="dark" onPress={() => router.push('/auth/login')} />
            <Button title="Kayıt ol" variant="outlined" onPress={() => router.push('/auth/register')} />
          </View>
        </Card>
        <View className="mt-4">
          <AppearanceCard />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader title="Hesabım" />
      <Card variant="promo-lilac" className="mb-6 flex-row flex-wrap items-center gap-4 p-6">
        <Avatar name={profile?.full_name} size={64} onTint />
        <View className="min-w-48 flex-1 gap-1">
          <Text variant="title-large" className="text-on-promo">
            {profile?.full_name || 'Üye'}
          </Text>
          <Text variant="body-medium" className="text-on-promo/70">
            {session.user.email}
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Pill
            label={isAdmin ? 'Yönetici' : isSalesRep ? 'Satış temsilcisi' : 'Müşteri'}
            tone="surface"
            icon={isAdmin ? 'tune' : isSalesRep ? 'badge' : 'person-outline'}
          />
          <Pill
            label={isAdmin || isSalesRep || isApproved ? 'Onaylı' : profile?.approval_status === 'rejected' ? 'Reddedildi' : 'Onay bekliyor'}
            tone={isAdmin || isSalesRep || isApproved ? 'success' : profile?.approval_status === 'rejected' ? 'danger' : 'warning'}
          />
          <Pill label={`Plan: ${subscription.tier}`} tone="surface" />
        </View>
      </Card>
      {profile && !isApproved ? (
        <Banner
          tone={profile.approval_status === 'rejected' ? 'error' : 'warning'}
          className="mb-3"
          message={
            profile.approval_status === 'rejected'
              ? 'Üyelik başvurunuz onaylanmadı. Ayrıntı için bizimle iletişime geçin.'
              : 'Üyeliğiniz yönetici onayı bekliyor. Onaylandığında fiyatları görüp sipariş verebilirsiniz.'
          }
        />
      ) : null}

      <View className="gap-3">
        <Button title="Siparişlerim" icon="receipt-long" variant="tonal" className="self-start" onPress={() => router.push('/orders')} />

        {isSalesRep ? <MyCustomers salesRepId={session.user.id} /> : null}

        <Card variant="outlined" className="max-w-3xl gap-4 p-6">
          <Text variant="title-large">{isSalesRep ? 'İletişim bilgilerim' : 'Müşteri bilgileri'}</Text>
          {!profileComplete ? (
            <Banner tone="error" message="Sipariş verebilmek için zorunlu alanları doldurun." />
          ) : null}
          {saved ? <Banner tone="success" message="Bilgileriniz kaydedildi." /> : null}
          {profile ? (
            <ProfileForm
              key={profile.updated_at}
              initial={profile}
              submitLabel="Kaydet"
              onSubmit={async (values) => {
                setSaved(false);
                await updateMyProfile(profile.id, values);
                await refreshProfile();
                setSaved(true);
              }}
            />
          ) : (
            <Loading />
          )}
        </Card>

        <AppearanceCard />

        <Button title="Çıkış yap" icon="logout" variant="text" className="self-start" onPress={() => void signOut()} />
      </View>
    </Screen>
  );
}

/** Satış temsilcisi: kendisine atanmış müşteriler; sipariş sepetten müşteri seçilerek verilir. */
function MyCustomers({ salesRepId }: { salesRepId: string }) {
  const customers = useAsync(() => listMyCustomers(salesRepId), [salesRepId]);
  return (
    <Card variant="filled" className="max-w-3xl gap-4 p-6">
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        <Text variant="title-large">Müşterilerim</Text>
        <Button title="Sipariş al" icon="add-shopping-cart" variant="dark" onPress={() => router.navigate('/')} />
      </View>
      <Text variant="body-small" className="text-on-surface-variant">
        Ürünleri sepete ekleyin, sepette müşteriyi seçip onun adına siparişi tamamlayın.
      </Text>
      {customers.loading ? <Loading /> : null}
      {customers.data?.length === 0 ? (
        <Text variant="body-medium" className="text-on-surface-variant">
          Size atanmış müşteri yok.
        </Text>
      ) : null}
      {customers.data?.map((c) => (
        <View key={c.id} className="flex-row items-center gap-3 rounded-2xl bg-surface p-3">
          <Avatar name={c.full_name} />
          <View className="flex-1">
            <Text variant="title-small">{c.full_name || 'İsimsiz'}</Text>
            <Text variant="body-small" className="text-on-surface-variant" numberOfLines={1}>
              {[c.phone, c.address].filter(Boolean).join(' · ')}
            </Text>
          </View>
          {c.account_code ? <Pill label={`Cari: ${c.account_code}`} /> : null}
        </View>
      ))}
    </Card>
  );
}

function AppearanceCard() {
  return (
    <Card variant="outlined" className="max-w-3xl gap-3 p-6">
      <Text variant="title-large">Görünüm</Text>
      <Text variant="body-small" className="text-on-surface-variant">
        Sistem seçiliyken cihazınızın açık / koyu ayarı izlenir. Seçim bu cihazda saklanır.
      </Text>
      <ThemeToggle className="max-w-md" />
    </Card>
  );
}
