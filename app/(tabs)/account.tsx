import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ProfileForm } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Avatar, Banner, Button, Card, Loading, Pill, Screen, Text } from '@/components/ui';
import { useSession } from '@/hooks/useSession';
import { useSubscription } from '@/hooks/useSubscription';
import { updateMyProfile } from '@/services/profile';

export default function AccountScreen() {
  const { session, profile, loading, isAdmin, isApproved, profileComplete, refreshProfile, signOut } = useSession();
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
          <Pill label={isAdmin ? 'Yönetici' : 'Müşteri'} tone="surface" icon={isAdmin ? 'tune' : 'person-outline'} />
          <Pill
            label={isAdmin || isApproved ? 'Onaylı' : profile?.approval_status === 'rejected' ? 'Reddedildi' : 'Onay bekliyor'}
            tone={isAdmin || isApproved ? 'success' : profile?.approval_status === 'rejected' ? 'danger' : 'warning'}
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

        <Card variant="outlined" className="max-w-3xl gap-4 p-6">
          <Text variant="title-large">Müşteri bilgileri</Text>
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

        <Button title="Çıkış yap" icon="logout" variant="text" className="self-start" onPress={() => void signOut()} />
      </View>
    </Screen>
  );
}
