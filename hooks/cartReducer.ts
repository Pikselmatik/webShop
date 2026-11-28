import type { CartItem } from '@/services/validation';

export type CartAction =
  | { type: 'add'; item: Omit<CartItem, 'quantity'>; quantity: number }
  | { type: 'setQuantity'; productId: string; quantity: number }
  | { type: 'remove'; productId: string }
  | { type: 'clear' }
  | { type: 'hydrate'; items: CartItem[] };

export const MAX_QUANTITY = 10000;

const clamp = (n: number) => Math.min(MAX_QUANTITY, Math.max(0, Math.floor(n)));

export function cartReducer(state: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case 'add': {
      const existing = state.find((i) => i.productId === action.item.productId);
      if (existing) {
        return state.map((i) =>
          i.productId === action.item.productId ? { ...i, quantity: clamp(i.quantity + action.quantity) } : i,
        );
      }
      const quantity = clamp(action.quantity);
      return quantity > 0 ? [...state, { ...action.item, quantity }] : state;
    }
    case 'setQuantity': {
      const quantity = clamp(action.quantity);
      if (quantity === 0) return state.filter((i) => i.productId !== action.productId);
      return state.map((i) => (i.productId === action.productId ? { ...i, quantity } : i));
    }
    case 'remove':
      return state.filter((i) => i.productId !== action.productId);
    case 'clear':
      return [];
    case 'hydrate':
      return action.items;
    default:
      return state;
  }
}

/** Ürün kimliğine göre sepetteki adetler (listelerde hızlı bakış için). */
export function cartQuantities(items: CartItem[]): Record<string, number> {
  return Object.fromEntries(items.map((i) => [i.productId, i.quantity]));
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((n, i) => n + i.quantity, 0);
}

export function cartTotal(items: CartItem[], prices: Record<string, { price: number }>): number | null {
  let total = 0;
  for (const item of items) {
    const p = prices[item.productId];
    if (!p) return null;
    total += p.price * item.quantity;
  }
  return Math.round(total * 100) / 100;
}
