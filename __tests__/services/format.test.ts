import { formatPrice } from '@/services/format';

describe('formatPrice', () => {
  it('TL biçiminde gösterir', () => {
    expect(formatPrice(1249.9)).toMatch(/1\.249,90/);
  });
});
