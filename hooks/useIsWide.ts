import { useWindowDimensions } from 'react-native';

export const WIDE_BREAKPOINT = 840; // M3 "expanded" pencere sınıfı

export function useIsWide(): boolean {
  return useWindowDimensions().width >= WIDE_BREAKPOINT;
}
