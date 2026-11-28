import { readFileSync } from 'fs';
import { join } from 'path';

import { colors, hexToRgbTriplet, tokenNames } from '@/constants/theme';

const css = readFileSync(join(__dirname, '..', 'global.css'), 'utf8');
const [lightCss, darkCss] = css.split('@media (prefers-color-scheme: dark)');

describe('tema token eşleşmesi', () => {
  it.each(tokenNames)('%s: global.css ile constants/theme.ts aynı', (token) => {
    expect(lightCss).toContain(`--color-${token}: ${hexToRgbTriplet(colors.light[token])};`);
    expect(darkCss).toContain(`--color-${token}: ${hexToRgbTriplet(colors.dark[token])};`);
  });
});
