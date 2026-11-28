import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { FEATURES } from '@/constants/features';
import { bumpCatalogVersion, getCatalogVersion, useCatalogVersion } from '@/hooks/useDataVersion';

function Probe() {
  return <Text>{`v${useCatalogVersion()}`}</Text>;
}

describe('useCatalogVersion', () => {
  // Hata: yönetimde popüler kategori değişince sol menü eski listeyi göstermeye devam ediyordu.
  it('yönetimdeki değişiklikten sonra dinleyen bileşenler yeni sürümü alır', async () => {
    const start = getCatalogVersion();
    await render(<Probe />);
    expect(screen.getByText(`v${start}`)).toBeTruthy();
    await act(async () => bumpCatalogVersion());
    expect(screen.getByText(`v${start + 1}`)).toBeTruthy();
  });
});

describe('FEATURES', () => {
  it('popüler kategoriler şimdilik pasif', () => {
    expect(FEATURES.popularCategories).toBe(false);
  });
});
