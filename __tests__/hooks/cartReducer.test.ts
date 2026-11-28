import { cartCount, cartReducer, cartTotal, MAX_QUANTITY } from '@/hooks/cartReducer';

const item = { productId: '11111111-1111-4111-8111-111111111111', slug: 's', name: 'Kalem', imageUrl: null, unit: 'adet' };

describe('cartReducer', () => {
  it('ürün ekler ve aynı ürünü birleştirir', () => {
    let s = cartReducer([], { type: 'add', item, quantity: 2 });
    s = cartReducer(s, { type: 'add', item, quantity: 3 });
    expect(s).toHaveLength(1);
    expect(s[0]?.quantity).toBe(5);
  });

  it('miktar 0 olunca ürünü çıkarır', () => {
    const s = cartReducer([{ ...item, quantity: 2 }], { type: 'setQuantity', productId: item.productId, quantity: 0 });
    expect(s).toEqual([]);
  });

  it('üst sınırı aşmaz', () => {
    const s = cartReducer([], { type: 'add', item, quantity: MAX_QUANTITY + 50 });
    expect(s[0]?.quantity).toBe(MAX_QUANTITY);
  });

  it('remove ve clear çalışır', () => {
    const s = [{ ...item, quantity: 1 }];
    expect(cartReducer(s, { type: 'remove', productId: item.productId })).toEqual([]);
    expect(cartReducer(s, { type: 'clear' })).toEqual([]);
  });
});

describe('cartCount / cartTotal', () => {
  const items = [
    { ...item, quantity: 2 },
    { ...item, productId: 'b', quantity: 1 },
  ];
  it('adetleri toplar', () => expect(cartCount(items)).toBe(3));
  it('fiyatlar varsa toplamı hesaplar', () => {
    expect(cartTotal(items, { [item.productId]: { price: 10.1 }, b: { price: 5 } })).toBe(25.2);
  });
  it('eksik fiyat varsa null döner', () => expect(cartTotal(items, {})).toBeNull());
});
