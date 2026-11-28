jest.mock('@/hooks/useSession', () => ({ useSession: jest.fn() }));

import { renderHook } from '@testing-library/react-native';

import { useSession } from '@/hooks/useSession';
import { useSubscription } from '@/hooks/useSubscription';

const mocked = useSession as jest.Mock;

describe('useSubscription', () => {
  it('ücretsiz planda bulk_order özelliği kapalıdır', async () => {
    mocked.mockReturnValue({ profile: { plan_tier: 'free', subscription_status: 'inactive' } });
    const { result } = await renderHook(() => useSubscription());
    expect(result.current.tier).toBe('free');
    expect(result.current.can('place_orders')).toBe(true);
    expect(result.current.can('bulk_order')).toBe(false);
  });

  it('aktif pro planda tüm özellikler açıktır', async () => {
    mocked.mockReturnValue({ profile: { plan_tier: 'pro', subscription_status: 'active' } });
    const { result } = await renderHook(() => useSubscription());
    expect(result.current.can('bulk_order')).toBe(true);
  });
});
