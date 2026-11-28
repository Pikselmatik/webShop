import { AdminOrders, ManageScreen } from '@/components/admin';
import { canManageOrders } from '@/components/layout';

export default function ManageOrdersScreen() {
  return (
    <ManageScreen title="Siparişler" subtitle="Tüm siparişler ve durum değişikliği talepleri" allowed={canManageOrders}>
      <AdminOrders />
    </ManageScreen>
  );
}
