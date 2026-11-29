const mockGet = jest.fn();
jest.mock('@/services/roles', () => ({ getNotifications: () => mockGet() }));
jest.mock('@/hooks/useSession', () => ({ useSession: () => ({ session: { user: { id: 'rep-1' } } }) }));

import { act, renderHook, waitFor } from '@testing-library/react-native';

import { bumpOrdersVersion } from '@/hooks/useDataVersion';
import { useNotifications } from '@/hooks/useNotifications';

describe('useNotifications', () => {
  // Hata: sipariş detayından onaylanınca "Onay bekleyenler" sayacı eski değerde (2) kalıyordu.
  it('sipariş durumu değişince sayıları hemen yeniler', async () => {
    mockGet.mockResolvedValueOnce({ pending_members: 0, pending_orders: 2, pending_discount_approvals: 0 });
    const { result } = await renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.pending_orders).toBe(2));

    mockGet.mockResolvedValueOnce({ pending_members: 0, pending_orders: 1, pending_discount_approvals: 0 });
    await act(async () => {
      bumpOrdersVersion();
    });
    await waitFor(() => expect(result.current.pending_orders).toBe(1));
  });
});
