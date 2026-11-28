/**
 * Ödeme / abonelik sağlayıcısı soyutlaması.
 * Şimdilik aktif bir ödeme sağlayıcısı yok: herkes `free` plandadır.
 * İleride Stripe / RevenueCat eklendiğinde yalnızca bu klasör güncellenecek;
 * uygulama özellik kısıtlarını `useSubscription()` üzerinden okur.
 */
export type PlanTier = 'free' | 'pro';
export type SubscriptionStatus = 'inactive' | 'trialing' | 'active' | 'past_due' | 'canceled';

export type Feature = 'place_orders' | 'order_history' | 'bulk_order' | 'priority_support';

export const planFeatures: Record<PlanTier, Feature[]> = {
  free: ['place_orders', 'order_history'],
  pro: ['place_orders', 'order_history', 'bulk_order', 'priority_support'],
};

export type Subscription = { tier: PlanTier; status: SubscriptionStatus; features: Feature[] };

export interface BillingProvider {
  getSubscription(profile: { plan_tier: string; subscription_status: string } | null): Subscription;
}

const asTier = (v: string | undefined): PlanTier => (v === 'pro' ? 'pro' : 'free');
const statuses: SubscriptionStatus[] = ['inactive', 'trialing', 'active', 'past_due', 'canceled'];
const asStatus = (v: string | undefined): SubscriptionStatus =>
  statuses.find((s) => s === v) ?? 'inactive';

/** Varsayılan sağlayıcı: profildeki alanları okur; pro plan yalnız aktif/deneme durumunda geçerlidir. */
export const defaultBillingProvider: BillingProvider = {
  getSubscription(profile) {
    const status = asStatus(profile?.subscription_status);
    const requested = asTier(profile?.plan_tier);
    const tier: PlanTier = requested === 'pro' && (status === 'active' || status === 'trialing') ? 'pro' : 'free';
    return { tier, status, features: planFeatures[tier] };
  },
};
