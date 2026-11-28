import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';

import { cartSchema, type CartItem } from '@/services/validation';

import { cartCount, cartReducer } from './cartReducer';

/** Eski sürümde tüm kullanıcılar tek anahtarı paylaşıyordu; okunmaz, silinir. */
const LEGACY_KEY = 'webshop.cart.v1';

/** Sepet her kullanıcı için ayrı saklanır; giriş yapmamış ziyaretçinin sepeti `guest`. */
export function cartStorageKey(userId?: string | null): string {
  return `webshop.cart.v2.${userId ?? 'guest'}`;
}

type CartContextValue = {
  items: CartItem[];
  count: number;
  add: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children, userId = null }: { children: ReactNode; userId?: string | null }) {
  const [items, dispatch] = useReducer(cartReducer, []);
  const key = cartStorageKey(userId);
  /** Hangi anahtarın sepeti yüklendi; yüklenmeden yazılmaz (başka kullanıcının sepetinin üzerine yazmamak için). */
  const loadedKey = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadedKey.current = null;
    dispatch({ type: 'hydrate', items: [] });
    AsyncStorage.removeItem(LEGACY_KEY).catch(() => undefined);
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (cancelled || !raw) return;
        const parsed = cartSchema.safeParse(JSON.parse(raw));
        if (parsed.success) dispatch({ type: 'hydrate', items: parsed.data });
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) loadedKey.current = key;
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  useEffect(() => {
    if (loadedKey.current !== key) return;
    AsyncStorage.setItem(key, JSON.stringify(items)).catch(() => undefined);
  }, [items, key]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: cartCount(items),
      add: (item, quantity = 1) => dispatch({ type: 'add', item, quantity }),
      setQuantity: (productId, quantity) => dispatch({ type: 'setQuantity', productId, quantity }),
      remove: (productId) => dispatch({ type: 'remove', productId }),
      clear: () => dispatch({ type: 'clear' }),
    }),
    [items],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart, CartProvider içinde kullanılmalı');
  return ctx;
}
