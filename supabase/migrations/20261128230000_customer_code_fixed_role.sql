-- Müşteri rolü sabit, benzersiz müşteri kodu, vergi dairesi, plan / abonelik alanlarının kaldırılması.
--
-- * Siteden kayıt olan herkes müşteridir ve müşteri kalır; personel de müşteriye çevrilemez.
--   Personel hesabı Edge Function (admin-create-user) ile app_metadata.role verilerek açılır.
-- * Her müşterinin benzersiz kodu vardır (C-1001, C-1002 ...). Kod otomatik atanır; yalnız üye yöneticisi değiştirir.
-- * plan_tier / subscription_status kullanılmıyordu, kaldırıldı.

-- ---------------------------------------------------------------------------
-- Profil kuralları (plan alanları çıkarıldı, müşteri rolü sabit, müşteri kodu korumalı)
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if new.id is distinct from old.id then
    raise exception 'Bu alanları değiştirme yetkiniz yok' using errcode = '42501';
  end if;
  if new.role is distinct from old.role and (new.role = 'customer' or old.role = 'customer') then
    raise exception 'Müşteri hesabının rolü değiştirilemez; personel de müşteri yapılamaz' using errcode = '42501';
  end if;
  -- "admin" rolünü yalnız yönetici verebilir / alabilir.
  if new.role is distinct from old.role and (new.role = 'admin' or old.role = 'admin') and not public.is_admin() then
    raise exception 'Yönetici rolünü yalnız yönetici atayabilir' using errcode = '42501';
  end if;
  if (new.role is distinct from old.role
      or new.sales_rep_id is distinct from old.sales_rep_id
      or new.account_code is distinct from old.account_code)
     and not public.has_permission('members.manage') then
    raise exception 'Bu alanları değiştirme yetkiniz yok' using errcode = '42501';
  end if;
  if (new.approval_status is distinct from old.approval_status
      or new.approved_at is distinct from old.approved_at
      or new.approved_by is distinct from old.approved_by)
     and not (public.has_permission('members.approve') or public.has_permission('members.manage')) then
    raise exception 'Bu alanları değiştirme yetkiniz yok' using errcode = '42501';
  end if;
  return new;
end;
$$;

alter table public.profiles drop column plan_tier, drop column subscription_status;
alter table public.profiles add column tax_office text;

-- ---------------------------------------------------------------------------
-- Müşteri kodu
-- ---------------------------------------------------------------------------
create sequence public.customer_code_seq;
select setval(
  'public.customer_code_seq',
  greatest(1000, coalesce((select max((substring(account_code from '^C-(\d+)$'))::int) from public.profiles), 1000))
);
revoke all on sequence public.customer_code_seq from public, anon, authenticated;

create or replace function public.assign_customer_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role = 'customer' then
    new.account_code := nullif(btrim(coalesce(new.account_code, '')), '');
    if new.account_code is null then
      new.account_code := 'C-' || nextval('public.customer_code_seq');
    end if;
  else
    new.account_code := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.assign_customer_code() from public, anon, authenticated;

-- Ad sırası: korumadan (profiles_protect_...) sonra çalışsın.
create trigger profiles_zz_customer_code
  before insert or update of role, account_code on public.profiles
  for each row execute function public.assign_customer_code();

update public.profiles set account_code = null where role <> 'customer' and account_code is not null;
update public.profiles p set account_code = 'C-' || nextval('public.customer_code_seq')
from (select id from public.profiles where role = 'customer' and account_code is null order by created_at) s
where p.id = s.id;

create unique index profiles_account_code_key on public.profiles (account_code);
alter table public.profiles add constraint profiles_customer_code_required
  check (role <> 'customer' or account_code is not null);

-- ---------------------------------------------------------------------------
-- Kayıt: müşteri olarak açılır; app_metadata.role (yalnız sunucu verebilir) personel hesabı açar
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := 'customer';
begin
  if exists (select 1 from public.roles where key = new.raw_app_meta_data ->> 'role') then
    v_role := new.raw_app_meta_data ->> 'role';
  end if;
  insert into public.profiles (id, full_name, phone, address, country, tax_number, tax_office, role, approval_status, approved_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    coalesce(new.raw_user_meta_data ->> 'address', ''),
    coalesce(new.raw_user_meta_data ->> 'country', ''),
    nullif(new.raw_user_meta_data ->> 'tax_number', ''),
    nullif(new.raw_user_meta_data ->> 'tax_office', ''),
    v_role,
    (case when v_role = 'customer' then 'pending' else 'approved' end)::public.approval_status,
    case when v_role = 'customer' then null else now() end
  );
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Kullanıcı detay sayfası: e-posta (auth.users) yalnız üye görme izniyle
-- ---------------------------------------------------------------------------
create or replace function public.member_email(p_user_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.has_permission('members.view') or p_user_id = auth.uid()) then
    raise exception 'Üye bilgilerini görme yetkiniz yok' using errcode = '42501';
  end if;
  return (select email from auth.users where id = p_user_id);
end;
$$;
revoke execute on function public.member_email(uuid) from public, anon;
grant execute on function public.member_email(uuid) to authenticated;
