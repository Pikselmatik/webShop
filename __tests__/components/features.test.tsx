jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  router: { push: jest.fn() },
}));

import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type React from 'react';

import { columnsForWidth, PriceTag, priceAccess, ProductCard, ProfileForm, PromoTile, QuantityStepper } from '@/components/features';

const product = {
  id: 'p1',
  category_id: 'c1',
  sku: 'KRT-001',
  slug: 'tukenmez-kalem-krt-001',
  name: 'Tükenmez Kalem',
  description: '',
  unit: 'kutu',
  image_url: null,
  stock: 10,
  is_active: true,
  created_at: '',
  updated_at: '',
  category: { id: 'c1', name: 'Kırtasiye', slug: 'kirtasiye' },
};

describe('PriceTag', () => {
  it('üye olmayan kullanıcıya fiyat yerine giriş çağrısı gösterir', async () => {
    await render(<PriceTag access="anon" price={{ price: 349, currency: 'TRY' }} />);
    expect(screen.getByText('Fiyatı görmek için giriş yapın')).toBeTruthy();
    expect(screen.queryByText(/349/)).toBeNull();
  });

  it('onay bekleyen üyeye fiyat göstermez', async () => {
    await render(<PriceTag access="pending" price={{ price: 349, currency: 'TRY' }} />);
    expect(screen.getByText('Fiyatlar üyelik onayından sonra görünür')).toBeTruthy();
    expect(screen.queryByText(/349/)).toBeNull();
  });

  it('erişim durumunu doğru hesaplar', () => {
    expect(priceAccess(false, false)).toBe('anon');
    expect(priceAccess(true, false)).toBe('pending');
    expect(priceAccess(true, true)).toBe('approved');
  });

  it('onaylı üyeye fiyatı gösterir', async () => {
    await render(<PriceTag access="approved" price={{ price: 349, currency: 'TRY' }} unit="kutu" />);
    expect(screen.getByText(/349,00/)).toBeTruthy();
  });
});

describe('ProductCard', () => {
  it('ürün detayına yönlendirir', async () => {
    await render(<ProductCard product={product} access="anon" />);
    expect(screen.getByText('Kırtasiye')).toBeTruthy();
    await fireEvent.press(screen.getByRole('link', { name: 'Tükenmez Kalem' }));
    expect(router.push).toHaveBeenCalledWith('/product/tukenmez-kalem-krt-001');
  });
});

describe('ProductCard hızlı sepete ekleme', () => {
  it('onaylı müşteriye fiyat ve ekle butonu gösterir', async () => {
    const onAdd = jest.fn();
    await render(<ProductCard product={product} access="approved" price={{ price: 49.9, currency: 'TRY' }} onAdd={onAdd} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Tükenmez Kalem sepete ekle' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('üye olmayana ve onay bekleyene ekle butonu göstermez', async () => {
    const { rerender } = await render(<ProductCard product={product} access="anon" onAdd={jest.fn()} />);
    expect(screen.queryByRole('button', { name: /sepete ekle/ })).toBeNull();
    expect(screen.getByText('Fiyat için giriş yapın')).toBeTruthy();
    await rerender(<ProductCard product={product} access="pending" onAdd={jest.fn()} />);
    expect(screen.queryByRole('button', { name: /sepete ekle/ })).toBeNull();
    expect(screen.getByText('Onay bekleniyor')).toBeTruthy();
  });

  it('stokta olmayan ürünü işaretler ve eklemeye izin vermez', async () => {
    await render(
      <ProductCard product={{ ...product, stock: 0 }} access="approved" price={{ price: 49.9, currency: 'TRY' }} onAdd={jest.fn()} />,
    );
    expect(screen.getByText('Tükendi')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /sepete ekle/ })).toBeNull();
  });
});

describe('ProductCard sepetteki adet', () => {
  it('sepetteki adedi gösterir ve karttan değiştirmeye izin verir', async () => {
    const onSet = jest.fn();
    await render(
      <ProductCard
        product={product}
        access="approved"
        price={{ price: 49.9, currency: 'TRY' }}
        onAdd={jest.fn()}
        cartQuantity={3}
        onSetQuantity={onSet}
      />,
    );
    expect(screen.getByText('Sepette 3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /sepete ekle/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Artır' }));
    expect(onSet).toHaveBeenLastCalledWith(4);
    await fireEvent.press(screen.getByRole('button', { name: 'Azalt' }));
    expect(onSet).toHaveBeenLastCalledWith(2);
  });

  it('sepette değilse adet etiketi göstermez', async () => {
    await render(<ProductCard product={product} access="approved" price={{ price: 49.9, currency: 'TRY' }} onAdd={jest.fn()} />);
    expect(screen.queryByText(/Sepette/)).toBeNull();
  });
});

describe('PromoTile', () => {
  it('basılınca yönlendirme fonksiyonunu çağırır', async () => {
    const onPress = jest.fn();
    await render(<PromoTile tone="promo-mint" title="Kırtasiye" subtitle="Kalemden deftere" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('link', { name: 'Kırtasiye' }));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('QuantityStepper', () => {
  it('sınırlar içinde artırıp azaltır', async () => {
    const onChange = jest.fn();
    await render(<QuantityStepper value={1} onChange={onChange} max={2} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Artır' }));
    expect(onChange).toHaveBeenCalledWith(2);
    await fireEvent.press(screen.getByRole('button', { name: 'Azalt' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('ProfileForm', () => {
  it('zorunlu alanlar boşken göndermez', async () => {
    const onSubmit = jest.fn();
    await render(<ProfileForm submitLabel="Kaydet" onSubmit={onSubmit} initial={{ country: '' }} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Kaydet' }));
    expect(await screen.findByText('Ad ve soyad zorunludur')).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('columnsForWidth', () => {
  it('genişliğe göre sütun sayısı verir', async () => {
    expect(columnsForWidth(360)).toBe(2);
    expect(columnsForWidth(800)).toBe(3);
    expect(columnsForWidth(1200)).toBe(4);
  });
});

describe('parsePct', () => {
  it('virgüllü yüzdeyi okur, boşu 0, metni NaN sayar', () => {
    const { parsePct } = jest.requireActual<typeof import('@/components/features/OrderStatusManager')>('@/components/features/OrderStatusManager');
    expect(parsePct('3,5')).toBe(3.5);
    expect(parsePct(' ')).toBe(0);
    expect(parsePct('abc')).toBeNaN();
  });
});
