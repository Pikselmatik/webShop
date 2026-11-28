import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { PriceTag, QuantityStepper } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Avatar, Banner, Button, Card, Chip, EmptyState, IconButton, Screen, Text, TextField } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { cartCount, cartTotal } from '@/hooks/cartReducer';
import { useCart } from '@/hooks/useCart';
import { useIsWide } from '@/hooks/useIsWide';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import { usePrices } from '@/hooks/usePrices';
import { useSession } from '@/hooks/useSession';
import { formatPrice } from '@/services/format';
import { placeOrder, placeOrderForCustomer } from '@/services/orders';
import { listMyCustomers } from '@/services/profile';

export default function CartScreen() {
  const { items, setQuantity, remove, clear } = useCart();
  const { session, isSignedIn, isApproved, isAdmin, isSalesRep, profileComplete } = useSession();
  // Satış temsilcisi siparişi atanmış müşterilerinden biri adına verir.
  const myCustomers = useAsync(
    () => (isSalesRep && session ? listMyCustomers(session.user.id) : Promise.resolve([])),
    [isSalesRep, session?.user.id],
  );
  const [customerId, setCustomerId] = useState<string | null>(null);
  const customer = myCustomers.data?.find((c) => c.id === customerId);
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
      const lines = items.map((i) => ({ productId: i.productId, quantity: i.quantity }));
      const orderId = isSalesRep
        ? await placeOrderForCustomer(customerId ?? '', lines, note)
        : await placeOrder(lines, note);
      setCustomerId(null);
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
      {isAdmin ? (
        <Banner tone="warning" message="Yönetici hesabıyla sipariş verilemez. Siparişler müşteri hesapları veya satış temsilcileri tarafından verilir." />
      ) : isSignedIn && !isApproved ? (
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
          {isSalesRep ? (
            <View className="gap-2">
              <Text variant="label-large">Sipariş kimin adına?</Text>
              {myCustomers.data && myCustomers.data.length === 0 ? (
                <Banner tone="warning" message="Size atanmış müşteri yok. Yöneticiden müşteri ataması isteyin." />
              ) : (
                <View className="flex-row flex-wrap gap-2">
                  {(myCustomers.data ?? []).map((c) => (
                    <Chip
                      key={c.id}
                      onFilled
                      label={c.full_name || 'İsimsiz'}
                      selected={customerId === c.id}
                      onPress={() => setCustomerId(c.id)}
                    />
                  ))}
                </View>
              )}
              {customer ? (
                <View className="flex-row items-center gap-3 rounded-2xl bg-surface p-3">
                  <Avatar name={customer.full_name} />
                  <View className="flex-1">
                    <Text variant="title-small">{customer.full_name}</Text>
                    <Text variant="body-small" className="text-on-surface-variant" numberOfLines={2}>
                      {customer.phone} · {customer.address}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}
          {!profileComplete && !isSalesRep ? (
            <>
              <Banner tone="error" message="Sipariş vermeden önce ad soyad, telefon, adres ve ülke bilgilerinizi tamamlayın." />
              <Button title="Bilgilerimi tamamla" variant="dark" onPress={() => router.navigate('/account')} />
            </>
          ) : (
            <>
              <TextField label="Sipariş notu" value={note} onChangeText={setNote} multiline helper="İsteğe bağlı" onFilled />
              {error ? <Banner tone="error" message={error} /> : null}
              <Button
                title={isSalesRep && customer ? `${customer.full_name} adına sipariş ver` : 'Siparişi tamamla'}
                icon="arrow-forward"
                iconRight
                size="lg"
                onPress={submit}
                loading={submitting}
                disabled={isSalesRep && !customer}
              />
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
