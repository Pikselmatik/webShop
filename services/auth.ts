import type { Session } from '@supabase/supabase-js';

import { toServiceError } from './errors';
import { supabase } from './supabase';
import { credentialsSchema, customerProfileSchema, registerSchema, type RegisterInput } from './validation';

export async function signIn(email: string, password: string): Promise<Session> {
  const creds = credentialsSchema.parse({ email, password });
  const { data, error } = await supabase.auth.signInWithPassword(creds);
  if (error) throw toServiceError(error);
  return data.session;
}

/**
 * Kayıt: müşteri bilgileri user metadata olarak gönderilir, veritabanındaki
 * handle_new_user tetikleyicisi profiles satırını oluşturur.
 * E-posta doğrulaması açıksa session null döner.
 */
export async function signUp(input: RegisterInput): Promise<{ session: Session | null }> {
  const parsed = registerSchema.parse(input);
  const profile = customerProfileSchema.parse(input);
  const { data, error } = await supabase.auth.signUp({
    email: parsed.email,
    password: parsed.password,
    options: { data: profile },
  });
  if (error) throw toServiceError(error);
  return { session: data.session };
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw toServiceError(error);
}

export async function getSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw toServiceError(error);
  return data.session;
}

export function onAuthChange(callback: (session: Session | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session));
  return () => data.subscription.unsubscribe();
}
