import { fireEvent, render, screen } from '@testing-library/react-native';

import { barHeight, RevenueChart } from '@/components/admin/RevenueChart';

describe('barHeight', () => {
  it('en büyük değere göre ölçekler, küçük değerleri görünür tutar', () => {
    expect(barHeight(100, 100, 120)).toBe(120);
    expect(barHeight(50, 100, 120)).toBe(60);
    expect(barHeight(1, 1000, 120)).toBe(4);
    expect(barHeight(0, 100, 120)).toBe(0);
    expect(barHeight(10, 0, 120)).toBe(0);
  });
});

describe('RevenueChart', () => {
  const data = [
    { day: '2026-11-27', revenue: 1000, orders: 2 },
    { day: '2026-11-28', revenue: 250, orders: 1 },
  ];

  it('toplamı gösterir, bir güne dokununca o günün değerini gösterir', async () => {
    await render(<RevenueChart data={data} />);
    expect(screen.getByText('30 günlük toplam')).toBeTruthy();
    expect(screen.getByText(/1\.250,00/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/250,00, 1 sipariş/));
    expect(screen.getByText(/1 sipariş$/)).toBeTruthy();
  });
});
