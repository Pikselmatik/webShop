import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Avatar, Banner, Button, Card, Chip, ChipRow, Loading, Pill, SearchField, Text, TextField } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useSession } from '@/hooks/useSession';
import {
  APPROVAL_STATUSES,
  assignSalesRep,
  listMembers,
  listSalesReps,
  roleLabel,
  setCustomerApproval,
  setDiscountLimit,
  setMemberRole,
  type ApprovalStatus,
  type UserRole,
} from '@/services/admin';
import { formatDate } from '@/services/format';
import { listRoles, type Role } from '@/services/roles';

import { StaffForm } from './StaffForm';
import { approvalStatusLabels, type Profile } from '@/services/profile';

const roleTone = (key: string) => (key === 'admin' ? 'dark' : key === 'customer' ? 'neutral' : 'primary');
const statusTone = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
} as const;

/**
 * Üye listesi. `customers`: Müşteriler sayfası (onay, temsilci atama). `staff`: Yönetim > Personel
 * (rol filtreleri, personel ekleme, rol değiştirme). Müşteri rolü sabit olduğundan iki liste ayrıdır.
 */
export function AdminMembers({ mode = 'customers' }: { mode?: 'customers' | 'staff' }) {
  const { profile: me, isAdmin, can } = useSession();
  const [role, setRole] = useState<UserRole | 'all'>(mode === 'customers' ? 'customer' : 'all');
  const [adding, setAdding] = useState(false);
  const roles = useAsync(listRoles, []);
  const roleNames = useMemo(() => Object.fromEntries((roles.data ?? []).map((x) => [x.key, x.name])), [roles.data]);
  const [status, setStatus] = useState<ApprovalStatus | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const members = useAsync(
    () =>
      listMembers({
        role: role === 'all' ? undefined : role,
        staffOnly: mode === 'staff' && role === 'all',
        status: role === 'customer' ? status : undefined,
        search: debounced,
        page,
      }),
    [role, status, debounced, page],
  );
  const reps = useAsync(listSalesReps, []);
  const repById = useMemo(() => Object.fromEntries((reps.data ?? []).map((r) => [r.id, r])), [reps.data]);

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      members.reload();
      reps.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Güncellenemedi');
    }
  };

  return (
    <View className="gap-4">
      {mode === 'staff' ? (
        <ChipRow>
          {[
            { key: 'all', label: 'Tüm personel' },
            ...(roles.data ?? []).filter((x) => x.key !== 'customer').map((x) => ({ key: x.key, label: x.name })),
          ].map((f) => (
            <Chip
              key={f.key}
              label={f.label}
              selected={role === f.key}
              onPress={() => {
                setRole(f.key);
                setPage(0);
              }}
            />
          ))}
        </ChipRow>
      ) : null}
      {adding ? (
        <StaffForm
          roles={(roles.data ?? []).filter((x) => x.key !== 'customer' && (x.key !== 'admin' || isAdmin))}
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            members.reload();
            reps.reload();
          }}
        />
      ) : null}
      <View className="flex-row flex-wrap items-center gap-3">
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder={mode === 'customers' ? 'Ad, telefon veya müşteri kodu' : 'Ad veya telefon'}
          accessibilityLabel="Üye ara"
          className="min-w-64 flex-1"
        />
        {mode === 'staff' && !adding && can('members.manage') ? (
          <Button title="Personel ekle" icon="person-add" onPress={() => setAdding(true)} />
        ) : null}
        {role === 'customer' ? (
          <View className="flex-row flex-wrap gap-2">
            <Chip label="Hepsi" selected={!status} onPress={() => setStatus(undefined)} />
            {APPROVAL_STATUSES.map((s) => (
              <Chip key={s} label={approvalStatusLabels[s]} selected={status === s} onPress={() => setStatus(s)} />
            ))}
          </View>
        ) : null}
      </View>

      {error || members.error ? <Banner tone="error" message={error ?? members.error?.message ?? ''} /> : null}
      {members.loading ? <Loading /> : null}
      {members.data?.items.length === 0 ? (
        <Text variant="body-medium" className="text-on-surface-variant">
          Bu filtrede üye yok.
        </Text>
      ) : null}

      <View className="gap-3">
        {members.data?.items.map((u) => (
          <MemberCard
            key={u.id}
            member={u}
            isMe={u.id === me?.id}
            rep={u.sales_rep_id ? repById[u.sales_rep_id] : undefined}
            reps={reps.data ?? []}
            expanded={expanded === u.id}
            onToggle={() => setExpanded(expanded === u.id ? null : u.id)}
            onApprove={(s) => run(() => setCustomerApproval(u.id, s))}
            onRole={(r) => run(() => setMemberRole(u.id, r))}
            roles={(roles.data ?? []).filter((x) => x.key !== 'customer' && (x.key !== 'admin' || isAdmin))}
            roleNames={roleNames}
            onAssign={(repId) => run(() => assignSalesRep(u.id, repId))}
            onDiscount={can('members.manage') ? (pct) => run(() => setDiscountLimit(u.id, pct)) : undefined}
          />
        ))}
      </View>

      {members.data && (members.data.hasMore || page > 0) ? (
        <View className="flex-row items-center justify-between">
          <Button
            title="Önceki"
            variant="text"
            icon="chevron-left"
            disabled={page === 0}
            onPress={() => setPage((p) => p - 1)}
          />
          <Text variant="label-medium" className="text-on-surface-variant">
            {members.data.total} üye
          </Text>
          <Button
            title="Sonraki"
            variant="text"
            icon="chevron-right"
            iconRight
            disabled={!members.data.hasMore}
            onPress={() => setPage((p) => p + 1)}
          />
        </View>
      ) : null}
    </View>
  );
}

function MemberCard({
  member: u,
  isMe,
  rep,
  reps,
  expanded,
  onToggle,
  onApprove,
  onRole,
  onAssign,
  onDiscount,
  roles,
  roleNames,
}: {
  member: Profile;
  isMe: boolean;
  rep?: Profile;
  reps: Profile[];
  roles: Role[];
  roleNames: Record<string, string>;
  expanded: boolean;
  onToggle: () => void;
  onApprove: (s: ApprovalStatus) => void;
  onRole: (r: UserRole) => void;
  onAssign: (repId: string | null) => void;
  onDiscount?: (pct: number) => Promise<void>;
}) {
  const isCustomer = u.role === 'customer';
  return (
    <Card variant="outlined" className="gap-4 p-5">
      <View className="flex-row flex-wrap items-center gap-4">
        <Avatar name={u.full_name} size={48} />
        <View className="min-w-48 flex-1 gap-1">
          <Text variant="title-medium">
            {u.full_name || 'İsimsiz üye'}
            {isMe ? ' (siz)' : ''}
          </Text>
          <Text variant="body-small" className="text-on-surface-variant">
            {[u.account_code ? `Müşteri kodu: ${u.account_code}` : null, u.phone, u.country]
              .filter(Boolean)
              .join(' · ') || '—'}
          </Text>
          <Text variant="body-small" className="text-on-surface-variant" numberOfLines={1}>
            {u.address || 'Adres yok'} · Kayıt: {formatDate(u.created_at)}
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Pill label={roleLabel(u.role, roleNames)} tone={roleTone(u.role)} />
          {isCustomer ? (
            <Pill label={approvalStatusLabels[u.approval_status]} tone={statusTone[u.approval_status]} />
          ) : null}
          {isCustomer ? (
            <Pill label={rep ? `Temsilci: ${rep.full_name}` : 'Temsilci yok'} tone="neutral" icon="badge" />
          ) : null}
          {!isCustomer && Number(u.max_discount_pct) > 0 ? (
            <Pill label={`İskonto limiti %${Number(u.max_discount_pct)}`} tone="neutral" icon="percent" />
          ) : null}
        </View>
      </View>

      <View className="flex-row flex-wrap gap-2">
        {isCustomer && u.approval_status !== 'approved' ? (
          <Button title="Onayla" icon="check" onPress={() => onApprove('approved')} />
        ) : null}
        {isCustomer && u.approval_status !== 'rejected' ? (
          <Button title="Reddet" variant="outlined" onPress={() => onApprove('rejected')} />
        ) : null}
        <Button
          title="Detay"
          variant="outlined"
          icon="person-search"
          onPress={() => router.push(`/admin/members/${u.id}`)}
        />
        <Button
          title={expanded ? 'Kapat' : isCustomer ? (u.sales_rep_id ? 'Temsilci değiştir' : 'Temsilci ata') : 'Rolü değiştir'}
          variant="tonal"
          icon={expanded ? 'expand-less' : 'tune'}
          onPress={onToggle}
        />
      </View>

      {expanded ? (
        <View className="gap-4 rounded-2xl bg-surface-container-low p-4">
          {isCustomer ? (
            <View className="gap-2">
              <Text variant="label-large">Satış temsilcisi</Text>
              {reps.length === 0 ? (
                <Text variant="body-small" className="text-on-surface-variant">
                  Önce bir kullanıcıyı satış temsilcisi yapın.
                </Text>
              ) : (
                <View className="flex-row flex-wrap gap-2">
                  <Chip onFilled label="Atanmamış" selected={!u.sales_rep_id} onPress={() => onAssign(null)} />
                  {reps.map((r: Profile) => (
                    <Chip
                      onFilled
                      key={r.id}
                      label={r.full_name || 'İsimsiz'}
                      selected={u.sales_rep_id === r.id}
                      onPress={() => onAssign(r.id)}
                    />
                  ))}
                </View>
              )}
            </View>
          ) : null}
          {isCustomer ? null : (
            <View className="gap-2">
              <Text variant="label-large">Rol</Text>
              {isMe ? (
                <Text variant="body-small" className="text-on-surface-variant">
                  Kendi rolünüzü değiştiremezsiniz.
                </Text>
              ) : (
                <View className="flex-row flex-wrap gap-2">
                  {roles.map((x) => (
                    <Chip
                      onFilled
                      key={x.key}
                      label={x.name}
                      selected={u.role === x.key}
                      onPress={() => u.role !== x.key && onRole(x.key)}
                    />
                  ))}
                </View>
              )}
              {u.role === 'sales_rep' ? (
                <Text variant="body-small" className="text-on-surface-variant">
                  Temsilcilikten çıkarılırsa müşterileri temsilcisiz kalır.
                </Text>
              ) : null}
            </View>
          )}
          {!isCustomer && u.role !== 'admin' && onDiscount ? <DiscountLimitEditor member={u} onSave={onDiscount} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

/** Yönetici: temsilcinin siparişlerde uygulayabileceği azami iskonto (%). Aşan iskonto yönetici onayına gider. */
function DiscountLimitEditor({ member, onSave }: { member: Profile; onSave: (pct: number) => Promise<void> }) {
  const [text, setText] = useState(String(Number(member.max_discount_pct)));
  const [saving, setSaving] = useState(false);
  const pct = Number(text.trim().replace(',', '.'));
  const invalid = !/^\d+([.,]\d{1,2})?$/.test(text.trim()) || pct >= 100;
  return (
    <View className="gap-2">
      <Text variant="label-large">İskonto limiti</Text>
      <Text variant="body-small" className="text-on-surface-variant">
        Temsilci siparişleri onaylarken ürün bazında veya fatura altı bu orana kadar iskonto uygulayabilir; üstü yönetici
        onayına gider.
      </Text>
      <View className="flex-row flex-wrap items-center gap-3">
        <View className="w-32">
          <TextField
            label="Azami %"
            onFilled
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            error={invalid ? '0–99 arası' : undefined}
          />
        </View>
        <Button
          title="Kaydet"
          icon="check"
          variant="tonal"
          loading={saving}
          disabled={invalid || pct === Number(member.max_discount_pct)}
          onPress={async () => {
            setSaving(true);
            try {
              await onSave(pct);
            } finally {
              setSaving(false);
            }
          }}
        />
      </View>
    </View>
  );
}
