import { fireEvent, render, screen } from '@testing-library/react-native';

import { Banner, Button, Chip, ChipRow, chipRowStyle, fontClass, IconButton, initials, Pill, SearchField, TextField } from '@/components/ui';
import { defaultTextColor } from '@/components/ui/Text';

describe('Button', () => {
  it('basılınca onPress çağrılır', async () => {
    const onPress = jest.fn();
    await render(<Button title="Kaydet" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Kaydet' }));
    expect(onPress).toHaveBeenCalled();
  });

  it('loading veya disabled iken basılamaz', async () => {
    const onPress = jest.fn();
    await render(<Button title="Kaydet" onPress={onPress} loading />);
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('TextField', () => {
  it('hata mesajını gösterir ve metni iletir', async () => {
    const onChange = jest.fn();
    await render(<TextField label="Adres" required error="Adres zorunludur" onChangeText={onChange} />);
    expect(screen.getByText('Adres zorunludur')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Adres'), 'İstanbul');
    expect(onChange).toHaveBeenCalledWith('İstanbul');
  });
});

describe('Chip / Banner', () => {
  it('seçili durumu erişilebilirlik bilgisine yansır', async () => {
    await render(<Chip label="Kırtasiye" selected />);
    expect(screen.getByRole('button', { name: /Kırtasiye/, selected: true })).toBeTruthy();
  });

  it('banner mesajı gösterir', async () => {
    await render(<Banner tone="error" message="Hata" />);
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});

describe('Text renk sınıfı', () => {
  it('renk verilince varsayılan rengi eklemez, verilmezse ekler', () => {
    expect(defaultTextColor('text-on-primary font-bold')).toBeUndefined();
    expect(defaultTextColor('text-primary/50')).toBeUndefined();
    expect(defaultTextColor('text-center')).toBe('text-on-surface');
    expect(defaultTextColor(undefined)).toBe('text-on-surface');
  });
});

describe('Text renk sınıfı (pastel tonlar)', () => {
  it('promo renklerini de renk sınıfı sayar', () => {
    expect(defaultTextColor('text-on-promo')).toBeUndefined();
    expect(defaultTextColor('text-promo-mint')).toBeUndefined();
  });
});

describe('fontClass', () => {
  it('varyantın kalınlığına uygun font dosyasını seçer', () => {
    expect(fontClass('body-medium')).toBe('font-w400');
    expect(fontClass('label-large')).toBe('font-w600');
    expect(fontClass('display-small')).toBe('font-w800');
    expect(fontClass('body-medium', '700')).toBe('font-w700');
  });
});

describe('initials / Avatar', () => {
  it('ad ve soyaddan Türkçe kurallarla baş harf üretir', () => {
    expect(initials('Deniz Yılmaz')).toBe('DY');
    expect(initials('ışık ilker')).toBe('Iİ');
    expect(initials('  Ayşe  ')).toBe('AY');
    expect(initials('Ali Rıza Can')).toBe('AC');
    expect(initials('')).toBe('?');
    expect(initials(null)).toBe('?');
  });
});

describe('SearchField', () => {
  it('yazılanı iletir ve temizle butonu ile boşaltır', async () => {
    const onChange = jest.fn();
    const { rerender } = await render(<SearchField value="" onChangeText={onChange} accessibilityLabel="Ürün ara" />);
    expect(screen.queryByRole('button', { name: 'Aramayı temizle' })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Ürün ara'), 'kalem');
    expect(onChange).toHaveBeenLastCalledWith('kalem');
    await rerender(<SearchField value="kalem" onChangeText={onChange} accessibilityLabel="Ürün ara" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Aramayı temizle' }));
    expect(onChange).toHaveBeenLastCalledWith('');
  });
});

describe('IconButton / Pill', () => {
  it('rozet sayısını gösterir, 99 üstünü kısaltır', async () => {
    const { rerender } = await render(<IconButton icon="shopping-bag" accessibilityLabel="Sepet" badge={3} />);
    expect(screen.getByText('3')).toBeTruthy();
    await rerender(<IconButton icon="shopping-bag" accessibilityLabel="Sepet" badge={150} />);
    expect(screen.getByText('99+')).toBeTruthy();
  });

  it('pill etiketini gösterir', async () => {
    await render(<Pill label="Onaylı" tone="success" icon="check" />);
    expect(screen.getByText('Onaylı')).toBeTruthy();
  });
});

describe('ChipRow', () => {
  // Hata: yatay satır boş kalan yüksekliği doldurup çipleri dikine uzatıyordu (Yönetim > Üyeler > Yöneticiler).
  it('satır büyümez, içeriği kadar yüksek kalır', async () => {
    expect(chipRowStyle).toEqual({ flexGrow: 0, flexShrink: 0 });
    await render(
      <ChipRow>
        <Chip label="Müşteriler" selected />
      </ChipRow>,
    );
    expect(screen.getByRole('button', { name: 'Müşteriler' })).toBeTruthy();
  });
});
