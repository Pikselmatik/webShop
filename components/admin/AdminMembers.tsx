import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Avatar, Banner, Button, Card, Chip, Loading, Pill, SearchField, Text } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useSession } from '@/hooks/useSession';
import {
  APPROVAL_STATUSES,
  assignSalesRep,
  listMembers,
  listSalesReps,
  roleLabels,
  setCustomerApproval,
  setMemberRole,
  USER_ROLES,
  type ApprovalStatus,
  type UserRole,
} from '@/services/admin';
import { formatDate } from '@/services/format';
import { approvalStatusLabels, type Profile } from '@/services/profile';

const roleTone = { customer: 'neutral', sales_rep: 'primary', admin: 'dark' } as const;
const statusTone = { pending: 'warning', approved: 'success', rejected: 'danger' } as const;

const roleFilters: { key: UserRole | 'all'; label: string }[] = [
  { key: 'customer', label: 'Müşteriler' },
  { key: 'sales_rep', label: 'Satış temsilcileri' },
  { key: 'admin', label: 'Yöneticiler' },
  { key: 'all', label: 'Tümü' },
];

/** Yönetim > Üyeler: rol / onay filtreleri, arama, onay, rol değiştirme ve temsilci atama. */
export function AdminMembers() {
  const { profile: me } = useSession();
  const [role, setRole] = useState<UserRole | 'all'>('customer');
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
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        {roleFilters.map((f) => (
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
      </ScrollView>
      <View className="flex-row flex-wrap items-center gap-3">
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="Ad, telefon veya cari kodu"
          accessibilityLabel="Üye ara"
          className="min-w-64 flex-1"
        />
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
            onAssign={(repId) => run(() => assignSalesRep(u.id, repId))}
          />
        ))}
      </View>

      {members.data && (members.data.hasMore || page > 0) ? (
        <View className="flex-row items-center justify-between">
          <Button title="Önceki" variant="text" icon="chevron-left" disabled={page === 0} onPress={() => setPage((p) => p - 1)} />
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
}: {
  member: Profile;
  isMe: boolean;
  rep?: Profile;
  reps: Profile[];
  expanded: boolean;
  onToggle: () => void;
  onApprove: (s: ApprovalStatus) => void;
  onRole: (r: UserRole) => void;
  onAssign: (repId: string | null) => void;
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
            {[u.phone, u.country, u.account_code ? `Cari: ${u.account_code}` : null].filter(Boolean).join(' · ') || '—'}
          </Text>
          <Text variant="body-small" className="text-on-surface-variant" numberOfLines={1}>
            {u.address || 'Adres yok'} · Kayıt: {formatDate(u.created_at)}
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          <Pill label={roleLabels[u.role]} tone={roleTone[u.role]} />
          {isCustomer ? <Pill label={approvalStatusLabels[u.approval_status]} tone={statusTone[u.approval_status]} /> : null}
          {isCustomer ? (
            <Pill label={rep ? `Temsilci: ${rep.full_name}` : 'Temsilci yok'} tone="neutral" icon="badge" />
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
          title={expanded ? 'Kapat' : isCustomer ? 'Temsilci / rol' : 'Rolü değiştir'}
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
                  {reps.map((r) => (
                    <Chip onFilled key={r.id} label={r.full_name || 'İsimsiz'} selected={u.sales_rep_id === r.id} onPress={() => onAssign(r.id)} />
                  ))}
                </View>
              )}
            </View>
          ) : null}
          <View className="gap-2">
            <Text variant="label-large">Rol</Text>
            {isMe ? (
              <Text variant="body-small" className="text-on-surface-variant">
                Kendi rolünüzü değiştiremezsiniz.
              </Text>
            ) : (
              <View className="flex-row flex-wrap gap-2">
                {USER_ROLES.map((r) => (
                  <Chip onFilled key={r} label={roleLabels[r]} selected={u.role === r} onPress={() => u.role !== r && onRole(r)} />
                ))}
              </View>
            )}
            {u.role === 'sales_rep' ? (
              <Text variant="body-small" className="text-on-surface-variant">
                Temsilcilikten çıkarılırsa müşterileri temsilcisiz kalır.
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
    </Card>
  );
}
