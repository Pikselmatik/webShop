import { DataTransfer, ManageScreen } from '@/components/admin';
import { canUseDataTransfer } from '@/components/layout';

export default function ManageDataScreen() {
  return (
    <ManageScreen title="Excel ile aktarım" subtitle="Ürün, kategori ve müşteri bilgilerini içe / dışa aktarın" allowed={canUseDataTransfer}>
      <DataTransfer />
    </ManageScreen>
  );
}
