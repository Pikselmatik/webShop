import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { PriceTag, QuantityStepper } from '@/components/features';
import { Banner, Button, Card, EmptyState, IconButton, Screen, Text, TextField } from '@/components/ui';
import { cartTotal } from '@/hooks/cartReducer';
import { useCart } from '@/hooks/useCart';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import { usePrices } from '@/hooks/usePrices';
import { useSession } from '@/hooks/useSession';
import { formatPrice } from '@/services/format';
import { placeOrder } from '@/services/orders';

export default function CartScreen() {
  const { items, setQuantity, remove, clear } = useCart();
  const { isSignedIn, isApproved, profileComplete } = useSession();
  const access = usePriceAccess();
  const ids = useMemo(() => items.map((i) => i.productId), [items]);
  const { prices } = usePrices(ids);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (items.length === 0) {
    return (
      <Screen>
        <Text variant="headline-medium">Sepet</Text>
        <EmptyState
          icon="remove-shopping-cart"
          title="Sepetiniz boş"
          message="Ürünleri inceleyip sepetinize ekleyebilirsiniz."
          action={<Button title="Alışverişe başla" onPress={() => router.push('/')} />}
        />
      </Screen>
    );
  }

  const total = cartTotal(items, prices);
  const currency = Object.values(prices)[0]?.currency ?? 'TRY';

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const orderId = await placeOrder(
        items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        note,
      );
      clear();
      setNote('');
      router.push(`/orders/${orderId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sipariş oluşturulamadı');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <Text variant="headline-medium" className="mb-4">
        Sepet
      </Text>
      <View className="gap-3">
        {items.map((item) => (
          <Card key={item.productId} variant="outlined" className="flex-row items-center gap-3 p-3">
            <Image source={item.imageUrl ?? undefined} style={{ width: 64, height: 64, borderRadius: 12 }} />
            <View className="flex-1 gap-1">
              <Text variant="title-small" numberOfLines={2} onPress={() => router.push(`/product/${item.slug}`)}>
                {item.name}
              </Text>
              <PriceTag access={access} price={prices[item.productId]} unit={item.unit} />
              <QuantityStepper value={item.quantity} onChange={(q) => setQuantity(item.productId, q)} />
            </View>
            <IconButton icon="delete-outline" accessibilityLabel="Sepetten çıkar" onPress={() => remove(item.productId)} />
          </Card>
        ))}
      </View>

      <Card variant="filled" className="mt-4 gap-3 p-4">
        {isSignedIn && !isApproved ? (
          <Banner message="Üyeliğiniz yönetici onayı bekliyor. Onaylandığında sepetinizdeki ürünlerle sipariş verebilirsiniz." />
        ) : isSignedIn ? (
          <>
            <View className="flex-row items-center justify-between">
              <Text variant="title-medium">Toplam</Text>
              <Text variant="title-large" className="text-primary">
                {total === null ? '—' : formatPrice(total, currency)}
              </Text>
            </View>
            {!profileComplete ? (
              <>
                <Banner tone="error" message="Sipariş vermeden önce ad soyad, telefon, adres ve ülke bilgilerinizi tamamlayın." />
                <Button title="Bilgilerimi tamamla" variant="tonal" onPress={() => router.push('/account')} />
              </>
            ) : (
              <>
                <TextField label="Sipariş notu" value={note} onChangeText={setNote} multiline helper="İsteğe bağlı" />
                {error ? <Banner tone="error" message={error} /> : null}
                <Button title="Siparişi tamamla" icon="check" onPress={submit} loading={submitting} />
              </>
            )}
          </>
        ) : (
          <>
            <Banner message="Fiyatları görmek ve sipariş vermek için giriş yapın." />
            <Button title="Giriş yap" onPress={() => router.push('/auth/login')} />
            <Button title="Kayıt ol" variant="outlined" onPress={() => router.push('/auth/register')} />
          </>
        )}
      </Card>
    </Screen>
  );
}
