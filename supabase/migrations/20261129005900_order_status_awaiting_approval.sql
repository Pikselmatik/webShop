-- "Yönetici onayında" durumu (limit aşan iskonto). Yeni enum değeri aynı işlemde kullanılamadığı için ayrı göç.
alter type public.order_status add value if not exists 'awaiting_approval' after 'pending';
