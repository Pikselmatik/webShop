-- Satış temsilcisi rolü (sahada müşteri noktalarını gezip sipariş alan eleman).
-- Enum değeri ayrı migration'da eklenir: PostgreSQL yeni değerin, eklendiği işlem
-- commit edilmeden kullanılmasına izin vermez.
alter type public.user_role add value if not exists 'sales_rep';
