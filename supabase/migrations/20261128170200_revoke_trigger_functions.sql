-- Tetikleyici fonksiyonları API üzerinden çağrılabilir olmasın (yalnız tetikleyici olarak çalışırlar).
revoke execute on function public.validate_profile_sales_rep() from public, anon, authenticated;
revoke execute on function public.release_customers_of_former_rep() from public, anon, authenticated;
