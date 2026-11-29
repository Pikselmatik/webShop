import { z } from 'zod';

import type { Tables } from '@/types/database.types';

import { slugify } from './adminProducts';
import { toServiceError } from './errors';
import { supabase } from './supabase';

export type Role = Tables<'roles'>;
export type Permission = Tables<'permissions'>;
export type RolePermission = Tables<'role_permissions'>;

/** Yönetici rolü: silinemez, izinleri değiştirilemez, her izne sahiptir. */
export const ADMIN_ROLE = 'admin';
export const CUSTOMER_ROLE = 'customer';

/** Sistemdeki izin anahtarları (veritabanı kurallarında kullanılır). */
export const PERMISSIONS = {
  pricesView: 'prices.view',
  catalogManage: 'catalog.manage',
  placeOwn: 'orders.place_own',
  placeForCustomers: 'orders.place_for_customers',
  viewAssigned: 'orders.view_assigned',
  updateStatus: 'orders.update_status',
  ordersViewAll: 'orders.view_all',
  approveDiscounts: 'orders.approve_discounts',
  membersView: 'members.view',
  membersApprove: 'members.approve',
  membersManage: 'members.manage',
  reportsView: 'reports.view',
} as const;
export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export async function listRoles(): Promise<Role[]> {
  const { data, error } = await supabase.from('roles').select('*').order('is_system', { ascending: false }).order('name').range(0, 199);
  if (error) throw toServiceError(error);
  return data;
}

export async function listPermissions(): Promise<Permission[]> {
  const { data, error } = await supabase.from('permissions').select('*').order('category').order('name').range(0, 499);
  if (error) throw toServiceError(error);
  return data;
}

/** Rol anahtarı → izin anahtarları kümesi */
export async function listRolePermissions(): Promise<Record<string, Set<string>>> {
  const { data, error } = await supabase.from('role_permissions').select('*').range(0, 4999);
  if (error) throw toServiceError(error);
  const map: Record<string, Set<string>> = {};
  for (const rp of data) (map[rp.role_key] ??= new Set()).add(rp.permission_key);
  return map;
}

export const roleFormSchema = z.object({
  name: z.string().trim().min(2, 'Rol adı en az 2 karakter olmalı').max(60),
  description: z.string().trim().max(300).default(''),
});

export const permissionFormSchema = z.object({
  name: z.string().trim().min(2, 'İzin adı en az 2 karakter olmalı').max(80),
  key: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9_.-]{1,59}$/, 'Anahtar küçük harf, rakam, nokta veya tire içermeli (ör. stok.sayim)'),
  description: z.string().trim().max(300).default(''),
  category: z.string().trim().max(40).default('Özel'),
});

/** "Depo Sorumlusu" → "depo-sorumlusu" (rol anahtarı) */
export function roleKeyFromName(name: string): string {
  const key = slugify(name).slice(0, 40);
  return /^[a-z]/.test(key) ? key : `rol-${key}`;
}

export async function createRole(input: z.input<typeof roleFormSchema>): Promise<Role> {
  const v = roleFormSchema.parse(input);
  const { data, error } = await supabase
    .from('roles')
    .insert({ key: roleKeyFromName(v.name), name: v.name, description: v.description })
    .select('*')
    .single();
  if (error) throw toServiceError(error.code === '23505' ? { message: 'Bu adla bir rol zaten var' } : error);
  return data;
}

export async function updateRole(key: string, input: z.input<typeof roleFormSchema>): Promise<void> {
  const v = roleFormSchema.parse(input);
  const { error } = await supabase.from('roles').update({ name: v.name, description: v.description }).eq('key', key);
  if (error) throw toServiceError(error);
}

export async function deleteRole(key: string): Promise<void> {
  const { error } = await supabase.from('roles').delete().eq('key', key);
  if (error) {
    throw toServiceError(error.code === '23503' ? { message: 'Bu rolde kullanıcı var; önce kullanıcıların rolünü değiştirin' } : error);
  }
}

export async function createPermission(input: z.input<typeof permissionFormSchema>): Promise<Permission> {
  const v = permissionFormSchema.parse(input);
  const { data, error } = await supabase.from('permissions').insert(v).select('*').single();
  if (error) throw toServiceError(error.code === '23505' ? { message: 'Bu anahtarla bir izin zaten var' } : error);
  return data;
}

export async function deletePermission(key: string): Promise<void> {
  const { error } = await supabase.from('permissions').delete().eq('key', key);
  if (error) throw toServiceError(error);
}

export async function setRolePermission(roleKey: string, permissionKey: string, granted: boolean): Promise<void> {
  if (roleKey === ADMIN_ROLE) throw toServiceError({ message: 'Yönetici rolünün izinleri değiştirilemez' });
  const { error } = granted
    ? await supabase.from('role_permissions').upsert({ role_key: roleKey, permission_key: permissionKey })
    : await supabase.from('role_permissions').delete().eq('role_key', roleKey).eq('permission_key', permissionKey);
  if (error) throw toServiceError(error);
}

export async function getMyPermissions(): Promise<string[]> {
  const { data, error } = await supabase.rpc('my_permissions');
  if (error) throw toServiceError(error);
  return data ?? [];
}

const notificationsSchema = z.object({
  pending_members: z.coerce.number().default(0),
  pending_orders: z.coerce.number().default(0),
  pending_discount_approvals: z.coerce.number().default(0),
});
export type Notifications = z.infer<typeof notificationsSchema>;

/** İzinlere göre bekleyen işler: onay bekleyen üye, temsilcinin onayındaki sipariş, yönetici onayındaki iskonto. */
export async function getNotifications(): Promise<Notifications> {
  const { data, error } = await supabase.rpc('my_notifications');
  if (error) throw toServiceError(error);
  return notificationsSchema.parse(data ?? {});
}

export const staffFormSchema = z.object({
  full_name: z.string().trim().min(2, 'Ad ve soyad zorunludur').max(120),
  email: z.string().trim().toLowerCase().email('Geçerli bir e-posta adresi girin'),
  phone: z.string().trim().max(20).default(''),
  password: z.string().min(8, 'Geçici şifre en az 8 karakter olmalı'),
  role: z.string().min(1, 'Rol seçin'),
});
export type StaffInput = z.input<typeof staffFormSchema>;

/** Yönetici: personel hesabı oluşturur (sunucu tarafında admin-create-user fonksiyonu). */
export async function createStaffAccount(input: StaffInput): Promise<string> {
  const v = staffFormSchema.parse(input);
  if (v.role === CUSTOMER_ROLE) throw toServiceError({ message: 'Müşteriler kendileri kayıt olur' });
  const { data, error } = await supabase.functions.invoke<{ id?: string; error?: string }>('admin-create-user', { body: v });
  if (error) {
    // Fonksiyonun döndürdüğü Türkçe hata mesajını göster
    let message = 'Hesap oluşturulamadı';
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      const body = (await ctx.json().catch(() => null)) as { error?: string } | null;
      if (body?.error) message = body.error;
    }
    throw toServiceError({ message });
  }
  if (!data?.id) throw toServiceError({ message: data?.error ?? 'Hesap oluşturulamadı' });
  return data.id;
}
