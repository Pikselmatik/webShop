import type { Tables } from '@/types/database.types';

import { toServiceError } from './errors';
import { supabase } from './supabase';
import { customerProfileSchema, staffProfileSchema, type CustomerProfileInput, type StaffProfileInput } from './validation';

export type Profile = Tables<'profiles'>;

export async function getMyProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw toServiceError(error);
  return data;
}

/** Yalnızca müşteri bilgi alanlarını günceller; rol / onay / müşteri kodu istemciden gönderilmez. */
export async function updateMyProfile(userId: string, input: CustomerProfileInput): Promise<Profile> {
  const values = customerProfileSchema.parse(input);
  const { data, error } = await supabase.from('profiles').update(values).eq('id', userId).select('*').single();
  if (error) throw toServiceError(error);
  return data;
}

/** Personel: yalnız ad soyad ve (isteğe bağlı) telefon. */
export async function updateMyStaffProfile(userId: string, input: StaffProfileInput): Promise<Profile> {
  const values = staffProfileSchema.parse(input);
  const { data, error } = await supabase.from('profiles').update(values).eq('id', userId).select('*').single();
  if (error) throw toServiceError(error);
  return data;
}

/** Sipariş için zorunlu bilgiler yalnız müşteride aranır; personelde iletişim bilgisi zorunlu değil. */
export function isProfileComplete(
  profile: (Pick<Profile, 'full_name' | 'phone' | 'address' | 'country'> & { role?: string }) | null,
): boolean {
  if (!profile) return false;
  if (profile.role && profile.role !== 'customer') return profile.full_name.trim().length > 0;
  return [profile.full_name, profile.phone, profile.address, profile.country].every((v) => v.trim().length > 0);
}

export const approvalStatusLabels: Record<Profile['approval_status'], string> = {
  pending: 'Onay bekliyor',
  approved: 'Onaylandı',
  rejected: 'Reddedildi',
};

/** Fiyat görme ve sipariş verme yetkisi: yönetici onaylı müşteri, yönetici veya satış temsilcisi. */
export function isApprovedProfile(profile: Pick<Profile, 'role' | 'approval_status'> | null): boolean {
  if (!profile) return false;
  return profile.role === 'admin' || profile.role === 'sales_rep' || profile.approval_status === 'approved';
}

/** Satış temsilcisi: kendisine atanmış müşteriler (RLS yalnız bunları döndürür). */
export async function listMyCustomers(salesRepId: string): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('sales_rep_id', salesRepId)
    .order('full_name', { ascending: true })
    .range(0, 199);
  if (error) throw toServiceError(error);
  return data;
}
