import { AdminMembers, ManageScreen } from '@/components/admin';
import { canManageCustomers } from '@/components/layout';

export default function ManageCustomersScreen() {
  return (
    <ManageScreen title="Müşteriler" subtitle="Onay, temsilci atama ve müşteri kartları" allowed={canManageCustomers}>
      <AdminMembers mode="customers" />
    </ManageScreen>
  );
}
