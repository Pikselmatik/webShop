import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { CartProvider, useCart } from '@/hooks/useCart';

const item = { productId: '11111111-1111-4111-8111-111111111111', slug: 's', name: 'Kalem', imageUrl: null, unit: 'adet' };
const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;

beforeEach(() => AsyncStorage.clear());

describe('useCart', () => {
  it('ürün ekler, sayıyı günceller ve kalıcı depolamaya yazar', async () => {
    const { result } = await renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(AsyncStorage.getItem).toHaveBeenCalled());
    await act(async () => {
      result.current.add(item, 2);
    });
    expect(result.current.count).toBe(2);
    await waitFor(async () => expect(await AsyncStorage.getItem('webshop.cart.v1')).toContain('Kalem'));
  });

  it('kayıtlı sepeti geri yükler, bozuk veriyi yok sayar', async () => {
    await AsyncStorage.setItem('webshop.cart.v1', JSON.stringify([{ ...item, quantity: 4 }]));
    const { result } = await renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(result.current.count).toBe(4));

    await AsyncStorage.setItem('webshop.cart.v1', '[{"bad":true}]');
    const second = await renderHook(() => useCart(), { wrapper });
    await waitFor(() => expect(AsyncStorage.getItem).toHaveBeenCalled());
    expect(second.result.current.count).toBe(0);
  });

  it('provider dışında hata verir', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useCart())).rejects.toThrow('CartProvider');
  });
});
