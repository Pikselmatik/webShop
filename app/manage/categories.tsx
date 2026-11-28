import { AdminCategories, ManageScreen } from '@/components/admin';
import { canManageCatalog } from '@/components/layout';

export default function ManageCategoriesScreen() {
  return (
    <ManageScreen title="Kategoriler" subtitle="Kategori ekleme, düzenleme ve silme" allowed={canManageCatalog}>
      <AdminCategories />
    </ManageScreen>
  );
}
