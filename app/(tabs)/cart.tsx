import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { PriceTag, QuantityStepper } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Banner, Button, Card, EmptyState, IconButton, Screen, Text, TextField } from '@/components/ui';
import { cartCount, cartTotal } from '@/hooks/cartReducer';
import { useCart } from '@/hooks/useCart';
import { useIsWide } from '@/hooks/useIsWide';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import { usePrices } from '@/hooks/usePrices';
import { useSession } from '@/hooks/useSession';
import { formatPrice } from '@/services/format';
import { placeOrder } from '@/services/orders';

export default function CartScreen() {
  const { items, setQuantity, remove, clear } = useCart();
  const { isSignedIn, isApproved, profileComplete } = useSession();
  const wide = useIsWide();
  const access = usePriceAccess();
  const ids = useMemo(() => items.map((i) => i.productId), [items]);
  const { prices } = usePrices(ids);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (items.length === 0) {
    return (
      <Screen>
        <PageHeader title="Sepet" />
        <EmptyState
          icon="shopping-bag"
          title="Sepetiniz boş"
          message="Ürünleri inceleyip sepetinize ekleyebilirsiniz."
          action={<Button title="Alışverişe başla" variant="dark" onPress={() => router.navigate('/')} />}
        />
      </Screen>
    );
  }

  const total = cartTotal(items, prices);
  const currency = Object.values(prices)[0]?.currency ?? 'TRY';
  const count = cartCount(items);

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

  const list = (
    <View className="gap-3">
      {items.map((item) => {
        const price = prices[item.productId];
        return (
          <Card key={item.productId} variant="outlined" className="flex-row flex-wrap items-center gap-4 p-3">
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={item.name}
              onPress={() => router.push(`/product/${item.slug}`)}
              className="flex-1 flex-row items-center gap-4"
              style={{ minWidth: 220 }}
            >
              <View className="overflow-hidden rounded-2xl bg-surface-container-low">
                <Image source={item.imageUrl ?? undefined} contentFit="cover" style={{ width: 80, height: 80 }} />
              </View>
              <View className="flex-1 gap-1">
                <Text variant="title-small" numberOfLines={2}>
                  {item.name}
                </Text>
                <PriceTag access={access} price={price} unit={item.unit} compact />
              </View>
            </Pressable>
            <View className="flex-row items-center gap-2">
              <QuantityStepper value={item.quantity} onChange={(q) => setQuantity(item.productId, q)} />
              {price ? (
                <Text variant="title-medium" className="min-w-24 text-right">
                  {formatPrice(price.price * item.quantity, price.currency)}
                </Text>
              ) : null}
              <IconButton icon="delete-outline" accessibilityLabel="Sepetten çıkar" onPress={() => remove(item.productId)} />
            </View>
          </Card>
        );
      })}
    </View>
  );

  const summary = (
    <Card variant="filled" className="gap-4 p-6">
      <Text variant="title-large">Sipariş özeti</Text>
      {isSignedIn && !isApproved ? (
        <Banner
          tone="warning"
          message="Üyeliğiniz yönetici onayı bekliyor. Onaylandığında sepetinizdeki ürünlerle sipariş verebilirsiniz."
        />
      ) : isSignedIn ? (
        <>
          <View className="flex-row items-center justify-between">
            <Text variant="body-medium" className="text-on-surface-variant">
              Ürünler ({count} adet)
            </Text>
            <Text variant="body-medium">{total === null ? '—' : formatPrice(total, currency)}</Text>
          </View>
          <View className="flex-row items-center justify-between border-t border-outline-variant pt-4">
            <Text variant="title-medium">Toplam</Text>
            <Text variant="headline-small" className="tracking-tight">
              {total === null ? '—' : formatPrice(total, currency)}
            </Text>
          </View>
          {!profileComplete ? (
            <>
              <Banner tone="error" message="Sipariş vermeden önce ad soyad, telefon, adres ve ülke bilgilerinizi tamamlayın." />
              <Button title="Bilgilerimi tamamla" variant="dark" onPress={() => router.navigate('/account')} />
            </>
          ) : (
            <>
              <TextField label="Sipariş notu" value={note} onChangeText={setNote} multiline helper="İsteğe bağlı" onFilled />
              {error ? <Banner tone="error" message={error} /> : null}
              <Button title="Siparişi tamamla" icon="arrow-forward" iconRight size="lg" onPress={submit} loading={submitting} />
            </>
          )}
        </>
      ) : (
        <>
          <Text variant="body-medium" className="text-on-surface-variant">
            Fiyatları görmek ve sipariş vermek için giriş yapın.
          </Text>
          <Button title="Giriş yap" variant="dark" onPress={() => router.push('/auth/login')} />
          <Button title="Kayıt ol" variant="outlined" onPress={() => router.push('/auth/register')} />
        </>
      )}
    </Card>
  );

  return (
    <Screen>
      <PageHeader title="Sepet" subtitle={`${count} ürün`} />
      {wide ? (
        <View className="flex-row items-start gap-8">
          <View className="flex-[1.6]">{list}</View>
          <View className="flex-1">{summary}</View>
        </View>
      ) : (
        <View className="gap-6">
          {list}
          {summary}
        </View>
      )}
    </Screen>
  );
}
