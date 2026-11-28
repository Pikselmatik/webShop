-- Ürün görselleri: Supabase Storage "product-images" alanı.
-- Okuma herkese açık (genel URL); yükleme / değiştirme / silme yalnız yönetici.
-- Not: storage şeması yalnız Supabase'de vardır; yerel test katmanında (supabase_shim.sql) bu migration atlanır.
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage şeması yok (yerel test); atlandı';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  execute $p$create policy "product-images: yönetici yükler" on storage.objects
    for insert to authenticated with check (bucket_id = 'product-images' and (select public.is_admin()))$p$;
  execute $p$create policy "product-images: yönetici günceller" on storage.objects
    for update to authenticated using (bucket_id = 'product-images' and (select public.is_admin()))
    with check (bucket_id = 'product-images' and (select public.is_admin()))$p$;
  execute $p$create policy "product-images: yönetici siler" on storage.objects
    for delete to authenticated using (bucket_id = 'product-images' and (select public.is_admin()))$p$;
end $$;
