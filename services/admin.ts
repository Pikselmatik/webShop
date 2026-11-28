import { toServiceError } from './errors';
import { supabase } from './supabase';

/** Yönetici ürün düzenleme işlemleri. Yetki RLS ile veritabanında kontrol edilir. */
export async function updateProduct(
  productId: string,
  values: { stock?: number; is_active?: boolean },
): Promise<void> {
  const { error } = await supabase.from('products').update(values).eq('id', productId);
  if (error) throw toServiceError(error);
}

export async function updateProductPrice(productId: string, price: number): Promise<void> {
  if (!Number.isFinite(price) || price < 0) throw toServiceError({ message: 'Geçerli bir fiyat girin' });
  const { error } = await supabase
    .from('product_prices')
    .upsert({ product_id: productId, price: Math.round(price * 100) / 100 });
  if (error) throw toServiceError(error);
}
