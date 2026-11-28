import { AdminProducts, ManageScreen } from '@/components/admin';
import { canManageCatalog } from '@/components/layout';

export default function ManageProductsScreen() {
  return (
    <ManageScreen title="Ürünler" subtitle="Ürün ekleme, fiyat ve stok" allowed={canManageCatalog}>
      <AdminProducts />
    </ManageScreen>
  );
}
