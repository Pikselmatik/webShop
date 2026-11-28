import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, type Href } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Dimensions, Modal, Pressable, View } from 'react-native';

import { Avatar, Text } from '@/components/ui';
import { useColors } from '@/hooks/useColors';
import { useSession } from '@/hooks/useSession';

import { canManageCatalog } from './nav';

type MenuIcon = 'person-outline' | 'table-view';
type MenuItem = { label: string; icon: MenuIcon; href: Href };

/** Excel ile içe / dışa aktarım: katalog (ürün, kategori) veya üye yönetimi (müşteri bilgileri) izni. */
export function canUseDataTransfer(can: (p: string) => boolean): boolean {
  return canManageCatalog(can) || can('members.manage');
}

/** Sağ üstteki avatar: tıklanınca Hesabım ve (yetkiliyse) Excel ile aktarım menüsü açılır. */
export function UserMenu() {
  const c = useColors();
  const { profile, can } = useSession();
  const anchor = useRef<ComponentRef<typeof Pressable>>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);

  const items: MenuItem[] = [
    { label: 'Hesabım', icon: 'person-outline', href: '/account' },
    ...(canUseDataTransfer(can) ? [{ label: 'Excel ile aktarım', icon: 'table-view' as const, href: '/manage/data' as Href }] : []),
  ];

  const open = () => {
    anchor.current?.measureInWindow((x, y, w, h) => {
      // Menü avatarın sağ kenarına hizalanır.
      const winW = Dimensions.get('window').width;
      setPos({ top: y + h + 8, right: Math.max(8, winW - (x + w)) });
    });
  };
  const go = (href: Href) => {
    setPos(null);
    router.navigate(href);
  };

  return (
    <>
      <Pressable
        ref={anchor}
        accessibilityRole="button"
        accessibilityLabel="Kullanıcı menüsü"
        accessibilityState={{ expanded: Boolean(pos) }}
        onPress={open}
        className="rounded-full"
      >
        <Avatar name={profile?.full_name} size={48} />
      </Pressable>
      <Modal transparent visible={Boolean(pos)} animationType="fade" onRequestClose={() => setPos(null)}>
        <Pressable accessibilityLabel="Menüyü kapat" className="flex-1" onPress={() => setPos(null)}>
          {pos ? (
            <View
              style={{ position: 'absolute', top: pos.top, right: pos.right }}
              className="min-w-56 gap-1 rounded-3xl border border-outline-variant bg-surface p-2"
            >
              <View className="px-4 pb-2 pt-3">
                <Text variant="title-small" numberOfLines={1}>
                  {profile?.full_name || 'Üye'}
                </Text>
              </View>
              {items.map((i) => (
                <Pressable
                  key={i.label}
                  accessibilityRole="menuitem"
                  onPress={() => go(i.href)}
                  className="min-h-12 flex-row items-center gap-3 rounded-full px-4 active:bg-surface-container-high"
                >
                  <MaterialIcons name={i.icon} size={20} color={c['on-surface-variant']} />
                  <Text variant="label-large">{i.label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </Pressable>
      </Modal>
    </>
  );
}
