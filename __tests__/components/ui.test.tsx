import { fireEvent, render, screen } from '@testing-library/react-native';

import { Banner, Button, Chip, TextField } from '@/components/ui';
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
