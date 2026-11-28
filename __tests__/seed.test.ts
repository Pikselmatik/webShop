import { readFileSync } from 'fs';
import { join } from 'path';

const seed = readFileSync(join(__dirname, '..', 'supabase', 'seed.sql'), 'utf8');

describe('seed.sql', () => {
  const productRows = [...seed.matchAll(/^\s+\('([a-z-]+)', '([A-Z]{3}-\d{3})', '([a-z0-9-]+)'/gm)];

  it('10 kategori ve 100 ürün içerir', () => {
    expect(new Set(productRows.map((r) => r[1])).size).toBe(10);
    expect(productRows).toHaveLength(100);
  });

  it('her kategoride 10 ürün var', () => {
    const counts: Record<string, number> = {};
    for (const r of productRows) counts[r[1]!] = (counts[r[1]!] ?? 0) + 1;
    expect(Object.values(counts)).toEqual(Array(10).fill(10));
  });

  it('stok kodları ve slug değerleri benzersiz', () => {
    expect(new Set(productRows.map((r) => r[2])).size).toBe(100);
    expect(new Set(productRows.map((r) => r[3])).size).toBe(100);
  });
});
