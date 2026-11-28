import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ProfileForm } from '@/components/features';
import { Banner, Button, Card, Loading, Screen, Text } from '@/components/ui';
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
        <Text variant="headline-medium">Hesabım</Text>
        <Card variant="filled" className="mt-4 gap-3 p-4">
          <Text variant="body-large">
            Fiyatları görmek ve sipariş verebilmek için üye girişi yapın ya da yeni hesap oluşturun.
          </Text>
          <Button title="Giriş yap" onPress={() => router.push('/auth/login')} />
          <Button title="Kayıt ol" variant="outlined" onPress={() => router.push('/auth/register')} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text variant="headline-medium">Hesabım</Text>
      <Text variant="body-medium" className="mb-4 text-on-surface-variant">
        {session.user.email} · {isAdmin ? 'Yönetici' : 'Müşteri'} · Plan: {subscription.tier}
      </Text>
      {profile && !isApproved ? (
        <Banner
          tone={profile.approval_status === 'rejected' ? 'error' : 'info'}
          className="mb-3"
          message={
            profile.approval_status === 'rejected'
              ? 'Üyelik başvurunuz onaylanmadı. Ayrıntı için bizimle iletişime geçin.'
              : 'Üyeliğiniz yönetici onayı bekliyor. Onaylandığında fiyatları görüp sipariş verebilirsiniz.'
          }
        />
      ) : null}

      <View className="gap-3">
        <Button title="Siparişlerim" icon="receipt-long" variant="tonal" onPress={() => router.push('/orders')} />

        <Card variant="outlined" className="gap-4 p-4">
          <Text variant="title-medium">Müşteri bilgileri</Text>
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

        <Button title="Çıkış yap" icon="logout" variant="text" onPress={() => void signOut()} />
      </View>
    </Screen>
  );
}
