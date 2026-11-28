import { colors } from '@/constants/theme';

import { useTheme } from './useTheme';

/** className kullanılamayan yerler (ikon rengi, navigasyon) için aktif temanın renkleri. */
export function useColors() {
  return colors[useTheme().scheme];
}
