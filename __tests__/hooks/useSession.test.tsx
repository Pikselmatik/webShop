const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ router: { replace: (...a: unknown[]) => mockReplace(...a) } }));
jest.mock('@/services/auth', () => ({
  getSession: jest.fn().mockResolvedValue(null),
  onAuthChange: jest.fn(() => () => undefined),
  signOut: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('@/services/profile', () => ({
  getMyProfile: jest.fn(),
  isApprovedProfile: () => false,
  isProfileComplete: () => false,
}));
jest.mock('@/services/roles', () => ({ getMyPermissions: jest.fn().mockResolvedValue([]) }));

import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { SessionProvider, useSession } from '@/hooks/useSession';
import * as auth from '@/services/auth';

const wrapper = ({ children }: { children: ReactNode }) => <SessionProvider>{children}</SessionProvider>;

describe('useSession', () => {
  // Hata: çıkış yapınca bulunulan sayfada (ör. Siparişlerim) kalınıyordu; doğrudan ana sayfaya gitmeli.
  it('çıkış yapınca ana sayfaya yönlendirir', async () => {
    const { result } = await renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.signOut();
    });
    expect(auth.signOut).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
});
