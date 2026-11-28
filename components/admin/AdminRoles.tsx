import { useMemo, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { Banner, Button, Card, cn, Loading, Pill, Text, TextField } from '@/components/ui';
import { useAsync } from '@/hooks/useAsync';
import { useColors } from '@/hooks/useColors';
import { ROOMY_WIDTH, useAppLayout } from '@/hooks/useIsWide';
import { fieldErrors } from '@/services/validation';
import {
  ADMIN_ROLE,
  createPermission,
  createRole,
  deletePermission,
  deleteRole,
  listPermissions,
  listRolePermissions,
  listRoles,
  permissionFormSchema,
  roleFormSchema,
  setRolePermission,
  updateRole,
  type Permission,
} from '@/services/roles';
import { countMembersByRole } from '@/services/admin';

/**
 * Yönetim > Roller ve izinler (yalnız yönetici): rolleri ve izinleri görür, yeni rol ve izin oluşturur,
 * her rolün hangi izinlere sahip olacağını seçer. Yönetici rolü her izne sahiptir ve değiştirilemez.
 */
export function AdminRoles() {
  const { contentWidth } = useAppLayout();
  const roomy = contentWidth >= ROOMY_WIDTH;
  const roles = useAsync(listRoles, []);
  const perms = useAsync(listPermissions, []);
  const matrix = useAsync(listRolePermissions, []);
  const counts = useAsync(countMembersByRole, []);
  const [selected, setSelected] = useState<string>('sales_rep');
  const [error, setError] = useState<string | null>(null);

  const role = roles.data?.find((r) => r.key === selected) ?? roles.data?.[0];
  const byCategory = useMemo(() => {
    const groups: Record<string, Permission[]> = {};
    for (const p of perms.data ?? []) (groups[p.category] ??= []).push(p);
    return groups;
  }, [perms.data]);

  const run = async (fn: () => Promise<unknown>, after: () => void) => {
    setError(null);
    try {
      await fn();
      after();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'İşlem yapılamadı');
    }
  };

  if (roles.loading || perms.loading || matrix.loading) return <Loading />;
  const err = error ?? roles.error?.message ?? perms.error?.message ?? matrix.error?.message;

  const roleList = (
    <View className="gap-3">
      <Text variant="title-large">Roller</Text>
      {(roles.data ?? []).map((r) => {
        const active = role?.key === r.key;
        const granted = r.key === ADMIN_ROLE ? (perms.data?.length ?? 0) : (matrix.data?.[r.key]?.size ?? 0);
        return (
          <Pressable
            key={r.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => setSelected(r.key)}
            className={cn('gap-1 rounded-3xl p-4', active ? 'bg-inverse-surface' : 'bg-surface-container-low active:bg-surface-container-high')}
          >
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text variant="title-small" className={active ? 'text-inverse-on-surface' : ''}>
                {r.name}
              </Text>
              {r.is_system ? <Pill label="Sistem" tone={active ? 'surface' : 'neutral'} /> : <Pill label="Özel" tone="primary" />}
            </View>
            <Text variant="body-small" className={active ? 'text-inverse-on-surface/70' : 'text-on-surface-variant'}>
              {counts.data?.[r.key] ?? 0} kullanıcı · {granted} izin
            </Text>
          </Pressable>
        );
      })}
      <NewRoleForm onCreated={(key) => { roles.reload(); setSelected(key); }} />
    </View>
  );

  return (
    <View className="gap-8">
      {err ? <Banner tone="error" message={err} /> : null}
      <View className={roomy ? 'flex-row items-start gap-6' : 'gap-6'}>
        <View className={roomy ? 'w-80' : ''}>{roleList}</View>
        {role ? (
          <Card variant="outlined" className={cn('gap-5 p-6', roomy && 'flex-1')}>
            <RoleHeader
              key={role.key}
              roleKey={role.key}
              name={role.name}
              description={role.description}
              isSystem={role.is_system}
              userCount={counts.data?.[role.key] ?? 0}
              onSaved={roles.reload}
              onDeleted={() => { roles.reload(); setSelected('sales_rep'); }}
              onError={setError}
            />
            {role.key === ADMIN_ROLE ? (
              <Banner message="Yönetici rolü sistemdeki her izne sahiptir; izinleri değiştirilemez ve rol silinemez." />
            ) : null}
            {Object.entries(byCategory).map(([category, list]) => (
              <View key={category} className="gap-2">
                <Text variant="label-large" className="text-on-surface-variant">
                  {category}
                </Text>
                {list.map((p) => (
                  <PermissionRow
                    key={p.key}
                    permission={p}
                    granted={role.key === ADMIN_ROLE || !!matrix.data?.[role.key]?.has(p.key)}
                    locked={role.key === ADMIN_ROLE}
                    onToggle={(v) => void run(() => setRolePermission(role.key, p.key, v), matrix.reload)}
                  />
                ))}
              </View>
            ))}
          </Card>
        ) : null}
      </View>

      <PermissionsSection permissions={perms.data ?? []} onChanged={() => { perms.reload(); matrix.reload(); }} onError={setError} />
    </View>
  );
}

function PermissionRow({ permission: p, granted, locked, onToggle }: { permission: Permission; granted: boolean; locked: boolean; onToggle: (v: boolean) => void }) {
  const c = useColors();
  return (
    <View className="min-h-14 flex-row items-center gap-3 rounded-2xl bg-surface-container-low px-4 py-2">
      <View className="flex-1 gap-0.5">
        <View className="flex-row flex-wrap items-center gap-2">
          <Text variant="title-small">{p.name}</Text>
          {!p.is_system ? <Pill label="Özel izin" tone="primary" /> : null}
        </View>
        <Text variant="body-small" className="text-on-surface-variant">
          {p.description || p.key}
        </Text>
      </View>
      <Switch
        value={granted}
        disabled={locked}
        onValueChange={onToggle}
        accessibilityLabel={`${p.name} izni`}
        trackColor={{ true: c.primary, false: c['surface-container-highest'] }}
      />
    </View>
  );
}

function RoleHeader({
  roleKey,
  name,
  description,
  isSystem,
  userCount,
  onSaved,
  onDeleted,
  onError,
}: {
  roleKey: string;
  name: string;
  description: string;
  isSystem: boolean;
  userCount: number;
  onSaved: () => void;
  onDeleted: () => void;
  onError: (m: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState({ name, description });
  if (!editing) {
    return (
      <View className="gap-2">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text variant="headline-small" className="tracking-tight">
            {name}
          </Text>
          <View className="flex-row gap-2">
            {roleKey !== ADMIN_ROLE ? <Button title="Düzenle" variant="tonal" icon="edit" onPress={() => setEditing(true)} /> : null}
            {!isSystem ? (
              <Button
                title="Sil"
                variant="outlined"
                icon="delete-outline"
                disabled={userCount > 0}
                onPress={() => {
                  onError(null);
                  deleteRole(roleKey).then(onDeleted, (e: unknown) => onError(e instanceof Error ? e.message : 'Silinemedi'));
                }}
              />
            ) : null}
          </View>
        </View>
        <Text variant="body-medium" className="text-on-surface-variant">
          {description || 'Açıklama yok'}
        </Text>
        {!isSystem && userCount > 0 ? (
          <Text variant="body-small" className="text-on-surface-variant">
            Silmek için önce bu roldeki {userCount} kullanıcının rolünü değiştirin.
          </Text>
        ) : null}
      </View>
    );
  }
  return (
    <View className="gap-3">
      <TextField label="Rol adı" value={values.name} onChangeText={(t) => setValues((v) => ({ ...v, name: t }))} />
      <TextField label="Açıklama" value={values.description} onChangeText={(t) => setValues((v) => ({ ...v, description: t }))} />
      <View className="flex-row gap-2">
        <Button
          title="Kaydet"
          icon="check"
          onPress={() => {
            onError(null);
            updateRole(roleKey, values).then(
              () => {
                setEditing(false);
                onSaved();
              },
              (e: unknown) => onError(e instanceof Error ? e.message : 'Kaydedilemedi'),
            );
          }}
        />
        <Button title="Vazgeç" variant="text" onPress={() => setEditing(false)} />
      </View>
    </View>
  );
}

function NewRoleForm({ onCreated }: { onCreated: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ name: '', description: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  if (!open) return <Button title="Yeni rol" icon="add" variant="dark" className="self-start" onPress={() => setOpen(true)} />;
  return (
    <Card variant="filled" className="gap-3 p-4">
      <Text variant="title-medium">Yeni rol</Text>
      <TextField label="Rol adı" required onFilled value={values.name} onChangeText={(t) => setValues((v) => ({ ...v, name: t }))} error={errors.name} placeholder="Örn. Depo sorumlusu" />
      <TextField label="Açıklama" onFilled value={values.description} onChangeText={(t) => setValues((v) => ({ ...v, description: t }))} />
      {formError ? <Banner tone="error" message={formError} /> : null}
      <Text variant="body-small" className="text-on-surface-variant">
        {"Rol oluştuktan sonra izinlerini seçin; Üyeler sekmesinden kullanıcılara atayın veya bu rolde personel hesabı açın."}
      </Text>
      <View className="flex-row gap-2">
        <Button
          title="Oluştur"
          icon="check"
          onPress={() => {
            const parsed = roleFormSchema.safeParse(values);
            if (!parsed.success) return setErrors(fieldErrors(parsed.error));
            setErrors({});
            setFormError(null);
            createRole(parsed.data).then(
              (r) => {
                setOpen(false);
                setValues({ name: '', description: '' });
                onCreated(r.key);
              },
              (e: unknown) => setFormError(e instanceof Error ? e.message : 'Oluşturulamadı'),
            );
          }}
        />
        <Button title="Vazgeç" variant="text" onPress={() => setOpen(false)} />
      </View>
    </Card>
  );
}

function PermissionsSection({ permissions, onChanged, onError }: { permissions: Permission[]; onChanged: () => void; onError: (m: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ name: '', key: '', description: '', category: 'Özel' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text variant="title-large">İzinler</Text>
        {!open ? <Button title="Yeni izin" icon="add" variant="dark" onPress={() => setOpen(true)} /> : null}
      </View>
      <Text variant="body-small" className="text-on-surface-variant">
        Sistem izinleri uygulamada ve veritabanı kurallarında kullanılır. Oluşturduğunuz özel izinler rollere atanabilir;
        uygulamada yeni bir işleve bağlanmaları için geliştirme gerekir.
      </Text>
      {open ? (
        <Card variant="filled" className="gap-3 p-4">
          <View className="flex-row flex-wrap gap-3">
            <TextField label="İzin adı" required onFilled value={values.name} onChangeText={(t) => setValues((v) => ({ ...v, name: t }))} error={errors.name} className="min-w-56 flex-1" placeholder="Örn. Stok sayımı" />
            <TextField label="Anahtar" required onFilled autoCapitalize="none" value={values.key} onChangeText={(t) => setValues((v) => ({ ...v, key: t }))} error={errors.key} className="min-w-56 flex-1" placeholder="stok.sayim" />
          </View>
          <View className="flex-row flex-wrap gap-3">
            <TextField label="Kategori" onFilled value={values.category} onChangeText={(t) => setValues((v) => ({ ...v, category: t }))} className="min-w-56 flex-1" />
            <TextField label="Açıklama" onFilled value={values.description} onChangeText={(t) => setValues((v) => ({ ...v, description: t }))} className="min-w-56 flex-1" />
          </View>
          <View className="flex-row gap-2">
            <Button
              title="Oluştur"
              icon="check"
              onPress={() => {
                const parsed = permissionFormSchema.safeParse(values);
                if (!parsed.success) return setErrors(fieldErrors(parsed.error));
                setErrors({});
                onError(null);
                createPermission(parsed.data).then(
                  () => {
                    setOpen(false);
                    setValues({ name: '', key: '', description: '', category: 'Özel' });
                    onChanged();
                  },
                  (e: unknown) => onError(e instanceof Error ? e.message : 'Oluşturulamadı'),
                );
              }}
            />
            <Button title="Vazgeç" variant="text" onPress={() => setOpen(false)} />
          </View>
        </Card>
      ) : null}
      <View className="flex-row flex-wrap gap-3">
        {permissions.map((p) => (
          <Card key={p.key} variant="outlined" className="min-w-64 flex-1 gap-1 p-4">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text variant="title-small">{p.name}</Text>
              <Pill label={p.is_system ? 'Sistem' : 'Özel'} tone={p.is_system ? 'neutral' : 'primary'} />
            </View>
            <Text variant="body-small" className="text-on-surface-variant">
              {p.category} · {p.key}
            </Text>
            {p.description ? <Text variant="body-small">{p.description}</Text> : null}
            {!p.is_system ? (
              <Button
                title="Sil"
                variant="text"
                icon="delete-outline"
                className="self-start"
                onPress={() => {
                  onError(null);
                  deletePermission(p.key).then(onChanged, (e: unknown) => onError(e instanceof Error ? e.message : 'Silinemedi'));
                }}
              />
            ) : null}
          </Card>
        ))}
      </View>
    </View>
  );
}
