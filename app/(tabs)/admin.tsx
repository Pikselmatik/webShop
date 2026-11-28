import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { Switch, View } from 'react-native';

import { OrderStatusChip } from '@/components/features';
import { PageHeader } from '@/components/layout';
import { Banner, Button, Card, Chip, Loading, Screen, SearchField, Text, TextField } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useColors } from '@/hooks/useColors';
import { usePrices } from '@/hooks/usePrices';
import { useProductList } from '@/hooks/useProductList';
import { useSession } from '@/hooks/useSession';
import {
  APPROVAL_STATUSES,
  listCustomers,
  setCustomerApproval,
  updateProduct,
  updateProductPrice,
  type ApprovalStatus,
} from '@/services/admin';
import { approvalStatusLabels } from '@/services/profile';
import type { ProductWithCategory } from '@/services/catalog';
import { formatDate, formatPrice } from '@/services/format';
import { listOrders, ORDER_STATUSES, orderStatusLabels, updateOrderStatus, type OrderStatus } from '@/services/orders';

/** structure.md > Yönetici: sitedeki her şeyi yapabilir. Yetki veritabanında (RLS) zorlanır. */
export default function AdminScreen() {
  const { isAdmin, loading } = useSession();
  const [tab, setTab] = useState<'customers' | 'orders' | 'products'>('customers');

  if (loading) return <Loading />;
  if (!isAdmin) return <Redirect href="/" />;

  return (
    <Screen>
      <PageHeader title="Yönetim" subtitle="Üyeler, siparişler ve ürünler" />
      <View className="mb-4 flex-row flex-wrap gap-2">
        <Chip label="Üyeler" selected={tab === 'customers'} onPress={() => setTab('customers')} />
        <Chip label="Siparişler" selected={tab === 'orders'} onPress={() => setTab('orders')} />
        <Chip label="Ürünler" selected={tab === 'products'} onPress={() => setTab('products')} />
      </View>
      {tab === 'customers' ? <AdminCustomers /> : tab === 'orders' ? <AdminOrders /> : <AdminProducts />}
    </Screen>
  );
}

function AdminCustomers() {
  const [status, setStatus] = useState<ApprovalStatus | undefined>('pending');
  const [page, setPage] = useState(0);
  const customers = useAsync(() => listCustomers({ page, status }), [page, status]);
  const [error, setError] = useState<string | null>(null);

  const decide = async (id: string, next: ApprovalStatus) => {
    setError(null);
    try {
      await setCustomerApproval(id, next);
      customers.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Güncellenemedi');
    }
  };

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {APPROVAL_STATUSES.map((s) => (
          <Chip key={s} label={approvalStatusLabels[s]} selected={status === s} onPress={() => { setStatus(s); setPage(0); }} />
        ))}
        <Chip label="Tümü" selected={!status} onPress={() => { setStatus(undefined); setPage(0); }} />
      </View>
      {error || customers.error ? <Banner tone="error" message={error ?? customers.error?.message ?? ''} /> : null}
      {customers.loading ? <Loading /> : null}
      {customers.data?.items.length === 0 ? <Text variant="body-medium">Bu durumda üye yok.</Text> : null}
      {customers.data?.items.map((u) => (
        <Card key={u.id} variant="outlined" className="gap-2 p-5">
          <View className="flex-row items-center justify-between gap-2">
            <Text variant="title-small" className="flex-1">
              {u.full_name || 'İsimsiz üye'}
            </Text>
            <Text variant="label-medium" className="text-on-surface-variant">
              {approvalStatusLabels[u.approval_status]}
            </Text>
          </View>
          <Text variant="body-medium">
            {u.phone || '—'} · {u.country || '—'}
          </Text>
          <Text variant="body-small" className="text-on-surface-variant">
            {u.address || 'Adres yok'}
            {u.tax_number ? ` · Vergi no: ${u.tax_number}` : ''}
            {u.account_code ? ` · Cari: ${u.account_code}` : ''}
          </Text>
          <Text variant="body-small" className="text-on-surface-variant">
            Kayıt: {formatDate(u.created_at)}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {u.approval_status !== 'approved' ? (
              <Button title="Onayla" icon="check" onPress={() => decide(u.id, 'approved')} />
            ) : null}
            {u.approval_status !== 'rejected' ? (
              <Button title="Reddet" variant="outlined" onPress={() => decide(u.id, 'rejected')} />
            ) : null}
          </View>
        </Card>
      ))}
      {customers.data ? (
        <View className="flex-row justify-between">
          <Button title="Önceki" variant="text" disabled={page === 0} onPress={() => setPage((p) => p - 1)} />
          <Button title="Sonraki" variant="text" disabled={!customers.data.hasMore} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}
    </View>
  );
}

function AdminOrders() {
  const [status, setStatus] = useState<OrderStatus | undefined>(undefined);
  const [page, setPage] = useState(0);
  const orders = useAsync(() => listOrders({ page, status }), [page, status]);
  const [error, setError] = useState<string | null>(null);

  const change = async (id: string, next: OrderStatus) => {
    setError(null);
    try {
      await updateOrderStatus(id, next);
      orders.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Güncellenemedi');
    }
  };

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        <Chip label="Tümü" selected={!status} onPress={() => { setStatus(undefined); setPage(0); }} />
        {ORDER_STATUSES.map((s) => (
          <Chip key={s} label={orderStatusLabels[s]} selected={status === s} onPress={() => { setStatus(s); setPage(0); }} />
        ))}
      </View>
      {error || orders.error ? <Banner tone="error" message={error ?? orders.error?.message ?? ''} /> : null}
      {orders.loading ? <Loading /> : null}
      {orders.data?.items.length === 0 ? <Text variant="body-medium">Sipariş yok.</Text> : null}
      {orders.data?.items.map((o) => (
        <Card key={o.id} variant="outlined" className="gap-2 p-5">
          <View className="flex-row items-center justify-between">
            <Text variant="title-small">#{o.id.slice(0, 8).toUpperCase()}</Text>
            <OrderStatusChip status={o.status} />
          </View>
          <Text variant="body-medium">
            {o.shipping_full_name} · {o.shipping_phone}
            {o.account_code ? ` · Cari: ${o.account_code}` : ''}
          </Text>
          <Text variant="body-small" className="text-on-surface-variant">
            {formatDate(o.created_at)} · {formatPrice(Number(o.total), o.currency)}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {ORDER_STATUSES.filter((s) => s !== o.status).map((s) => (
              <Button key={s} title={orderStatusLabels[s]} variant={s === 'cancelled' ? 'text' : 'outlined'} onPress={() => change(o.id, s)} />
            ))}
          </View>
        </Card>
      ))}
      {orders.data ? (
        <View className="flex-row justify-between">
          <Button title="Önceki" variant="text" disabled={page === 0} onPress={() => setPage((p) => p - 1)} />
          <Button title="Sonraki" variant="text" disabled={!orders.data.hasMore} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}
    </View>
  );
}

function AdminProducts() {
  const [search, setSearch] = useState('');
  const list = useProductList({ search });
  const ids = useMemo(() => list.products.map((p) => p.id), [list.products]);
  const { prices } = usePrices(ids);
  return (
    <View className="gap-3">
      <SearchField value={search} onChangeText={setSearch} placeholder="Ürün ara" accessibilityLabel="Ürün ara" />
      {list.error ? <Banner tone="error" message={list.error.message} /> : null}
      {list.products.map((p) => (
        <AdminProductRow key={`${p.id}-${prices[p.id]?.price ?? ''}`} product={p} price={prices[p.id]?.price} />
      ))}
      {list.loading ? <Loading /> : null}
      {list.hasMore && !list.loading ? <Button title="Daha fazla" variant="tonal" onPress={list.loadMore} /> : null}
    </View>
  );
}

function AdminProductRow({ product, price }: { product: ProductWithCategory; price?: number }) {
  const c = useColors();
  const [priceText, setPriceText] = useState(price !== undefined ? String(price) : '');
  const [stockText, setStockText] = useState(String(product.stock));
  const [active, setActive] = useState(product.is_active);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setMessage(null);
    const nextPrice = Number(priceText.replace(',', '.'));
    const nextStock = Number(stockText);
    if (!Number.isFinite(nextPrice) || nextPrice < 0 || !Number.isInteger(nextStock) || nextStock < 0) {
      setMessage({ tone: 'error', text: 'Fiyat ve stok geçerli sayılar olmalı' });
      return;
    }
    setSaving(true);
    try {
      await updateProduct(product.id, { stock: nextStock, is_active: active });
      await updateProductPrice(product.id, nextPrice);
      setMessage({ tone: 'success', text: 'Kaydedildi' });
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof Error ? e.message : 'Kaydedilemedi' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card variant="outlined" className="gap-3 p-5">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1">
          <Text variant="title-small">{product.name}</Text>
          <Text variant="body-small" className="text-on-surface-variant">
            {product.sku} · {product.category?.name}
          </Text>
        </View>
        <View className="min-h-12 flex-row items-center gap-2">
          <Text variant="label-medium">{active ? 'Yayında' : 'Gizli'}</Text>
          <Switch
            value={active}
            onValueChange={setActive}
            accessibilityLabel="Yayında"
            trackColor={{ true: c.primary, false: c['surface-container-highest'] }}
          />
        </View>
      </View>
      <View className="flex-row gap-3">
        <TextField label="Fiyat (TRY)" value={priceText} onChangeText={setPriceText} keyboardType="decimal-pad" className="flex-1" />
        <TextField label="Stok" value={stockText} onChangeText={setStockText} keyboardType="number-pad" className="flex-1" />
      </View>
      {message ? <Banner tone={message.tone} message={message.text} /> : null}
      <Button title="Kaydet" variant="tonal" onPress={save} loading={saving} />
    </Card>
  );
}
