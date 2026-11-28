import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import * as auth from '@/services/auth';
import { getMyProfile, isApprovedProfile, isProfileComplete, type Profile } from '@/services/profile';

type SessionContextValue = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  /** Oturum ve (varsa) profil yüklenene kadar true */
  isSignedIn: boolean;
  isAdmin: boolean;
  /** Sahada müşteri adına sipariş alan satış temsilcisi */
  isSalesRep: boolean;
  /** Yönetici onaylı müşteri (veya yönetici): fiyat görebilir ve sipariş verebilir */
  isApproved: boolean;
  approvalStatus: Profile['approval_status'] | null;
  profileComplete: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      return;
    }
    setProfileLoading(true);
    try {
      const next = await getMyProfile(s.user.id);
      setProfile((prev) => (prev && next && prev.updated_at === next.updated_at && prev.id === next.id ? prev : next));
    } catch {
      setProfile(null);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    auth
      .getSession()
      .then(async (s) => {
        if (!active) return;
        setSession(s);
        await loadProfile(s);
      })
      .catch(() => undefined)
      .finally(() => active && setLoading(false));
    const unsubscribe = auth.onAuthChange((s) => {
      setSession(s);
      void loadProfile(s);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(() => loadProfile(session), [loadProfile, session]);
  const signOut = useCallback(async () => {
    await auth.signOut();
    setSession(null);
    setProfile(null);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      session,
      profile,
      loading: loading || profileLoading,
      isSignedIn: session !== null,
      isAdmin: profile?.role === 'admin',
      isSalesRep: profile?.role === 'sales_rep',
      isApproved: isApprovedProfile(profile),
      approvalStatus: profile?.approval_status ?? null,
      profileComplete: isProfileComplete(profile),
      refreshProfile,
      signOut,
    }),
    [session, profile, loading, profileLoading, refreshProfile, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession, SessionProvider içinde kullanılmalı');
  return ctx;
}
