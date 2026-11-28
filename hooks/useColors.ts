import { useColorScheme } from 'react-native';

import { colors } from '@/constants/theme';

/** className kullanılamayan yerler (ikon rengi, navigasyon) için aktif temanın renkleri. */
export function useColors() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return colors[scheme];
}
