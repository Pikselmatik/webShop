import type { Tables } from '@/types/database.types';

import { toServiceError } from './errors';
import { supabase } from './supabase';
import { customerProfileSchema, type CustomerProfileInput } from './validation';

export type Profile = Tables<'profiles'>;

export async function getMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw toServiceError(error);
  return data;
}

/** Yalnızca müşteri bilgi alanlarını günceller; rol/plan alanları istemciden gönderilmez. */
export async function updateMyProfile(userId: string, input: CustomerProfileInput): Promise<Profile> {
  const values = customerProfileSchema.parse(input);
  const { data, error } = await supabase.from('profiles').update(values).eq('id', userId).select('*').single();
  if (error) throw toServiceError(error);
  return data;
}

export function isProfileComplete(profile: Pick<Profile, 'full_name' | 'phone' | 'address' | 'country'> | null): boolean {
  if (!profile) return false;
  return [profile.full_name, profile.phone, profile.address, profile.country].every((v) => v.trim().length > 0);
}

export const approvalStatusLabels: Record<Profile['approval_status'], string> = {
  pending: 'Onay bekliyor',
  approved: 'Onaylandı',
  rejected: 'Reddedildi',
};

/** Fiyat görme ve sipariş verme yetkisi: yönetici onaylı müşteri veya yönetici. */
export function isApprovedProfile(profile: Pick<Profile, 'role' | 'approval_status'> | null): boolean {
  if (!profile) return false;
  return profile.role === 'admin' || profile.approval_status === 'approved';
}
