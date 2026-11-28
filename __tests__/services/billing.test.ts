import { defaultBillingProvider } from '@/services/billing';

describe('defaultBillingProvider', () => {
  it('profil yoksa ücretsiz plan döner', () => {
    expect(defaultBillingProvider.getSubscription(null)).toMatchObject({ tier: 'free', status: 'inactive' });
  });

  it('pro plan yalnız aktif abonelikte geçerlidir', () => {
    expect(defaultBillingProvider.getSubscription({ plan_tier: 'pro', subscription_status: 'active' }).tier).toBe('pro');
    expect(defaultBillingProvider.getSubscription({ plan_tier: 'pro', subscription_status: 'past_due' }).tier).toBe('free');
  });

  it('bilinmeyen değerleri güvenli varsayılana çevirir', () => {
    expect(defaultBillingProvider.getSubscription({ plan_tier: 'gold', subscription_status: '??' })).toMatchObject({
      tier: 'free',
      status: 'inactive',
    });
  });
});
