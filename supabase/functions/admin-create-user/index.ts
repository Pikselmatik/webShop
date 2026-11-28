// Yönetici panelinden personel (satış temsilcisi, yönetici veya özel rol) hesabı oluşturur.
// Kendi kendine kayıt her zaman "müşteri" oluşturur; personel hesapları yalnız buradan açılır.
//
// Yetki: çağıranın "members.manage" izni olmalı; "admin" rolü yalnız yönetici tarafından verilebilir.
// Servis anahtarı (SUPABASE_SERVICE_ROLE_KEY) yalnız bu fonksiyonun sunucu ortamında bulunur.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

type Body = { email?: unknown; password?: unknown; full_name?: unknown; phone?: unknown; role?: unknown };

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'Yalnız POST' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization') ?? '';

  // Çağıranın kendi oturumuyla yetki kontrolü (RLS ve izin fonksiyonları geçerli)
  const asCaller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: userData, error: userError } = await asCaller.auth.getUser();
  if (userError || !userData.user) return json(401, { error: 'Oturum bulunamadı' });

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'Geçersiz istek' });
  }
  const email = str(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const fullName = str(body.full_name);
  const phone = str(body.phone);
  const role = str(body.role);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: 'Geçerli bir e-posta adresi girin' });
  if (password.length < 8) return json(400, { error: 'Geçici şifre en az 8 karakter olmalı' });
  if (fullName.length < 2) return json(400, { error: 'Ad ve soyad zorunludur' });
  if (!role) return json(400, { error: 'Rol seçin' });

  const { data: canManage } = await asCaller.rpc('has_permission', { p_permission: 'members.manage' });
  if (!canManage) return json(403, { error: 'Bu işlem için üye yönetimi izni gerekir' });
  if (role === 'admin') {
    const { data: isAdmin } = await asCaller.rpc('is_admin');
    if (!isAdmin) return json(403, { error: 'Yönetici hesabını yalnız yönetici oluşturabilir' });
  }
  const { data: roleRow } = await asCaller.from('roles').select('key').eq('key', role).maybeSingle();
  if (!roleRow) return json(400, { error: 'Rol bulunamadı' });
  if (role === 'customer') return json(400, { error: 'Müşteriler siteden kayıt olur; personel rolü seçin' });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    // Rol yalnız app_metadata ile verilir (istemci değiştiremez); handle_new_user profili bu rolle, onaylı açar.
    app_metadata: { role },
    user_metadata: { full_name: fullName, phone, address: '', country: '' },
  });
  if (createError || !created.user) {
    const exists = /already|registered|exists/i.test(createError?.message ?? '');
    return json(exists ? 409 : 400, { error: exists ? 'Bu e-posta adresiyle zaten bir hesap var' : 'Hesap oluşturulamadı' });
  }

  const { error: profileError } = await admin
    .from('profiles')
    .update({ approved_by: userData.user.id })
    .eq('id', created.user.id);
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return json(500, { error: 'Profil oluşturulamadı; hesap geri alındı' });
  }

  return json(200, { id: created.user.id });
});
