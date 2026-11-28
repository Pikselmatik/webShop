import type { Session } from '@supabase/supabase-js';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import * as auth from '@/services/auth';
import { getMyProfile, isApprovedProfile, isProfileComplete, type Profile } from '@/services/profile';
import { getMyPermissions } from '@/services/roles';

type SessionContextValue = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  /** Oturum ve (varsa) profil yüklenene kadar true */
  isSignedIn: boolean;
  isAdmin: boolean;
  /** Sahada müşteri adına sipariş alan satış temsilcisi (müşteri adına sipariş izni) */
  isSalesRep: boolean;
  /** Oturumdaki kullanıcının izinleri (veritabanında my_permissions) */
  permissions: string[];
  can: (permission: string) => boolean;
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
  const [permissions, setPermissions] = useState<string[]>([]);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!s) {
      setProfile(null);
      setPermissions([]);
      return;
    }
    setProfileLoading(true);
    try {
      const [next, perms] = await Promise.all([getMyProfile(s.user.id), getMyPermissions().catch(() => [] as string[])]);
      setPermissions((prev) => (prev.join() === perms.join() ? prev : perms));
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
    setPermissions([]);
    // Bulunulan sayfa (Siparişlerim, Yönetim...) oturumsuz anlamsız; doğrudan ana sayfaya dön.
    router.replace('/');
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      session,
      profile,
      loading: loading || profileLoading,
      isSignedIn: session !== null,
      isAdmin: profile?.role === 'admin',
      isSalesRep: permissions.includes('orders.place_for_customers'),
      permissions,
      can: (p: string) => profile?.role === 'admin' || permissions.includes(p),
      isApproved: isApprovedProfile(profile),
      approvalStatus: profile?.approval_status ?? null,
      profileComplete: isProfileComplete(profile),
      refreshProfile,
      signOut,
    }),
    [session, profile, permissions, loading, profileLoading, refreshProfile, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession, SessionProvider içinde kullanılmalı');
  return ctx;
}
