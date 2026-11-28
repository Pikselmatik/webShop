-- Demo kullanıcılarını ve siparişlerini kaldırır (e-postası @demo.example.com olanlar).
begin;
delete from public.orders where user_id in (select id from auth.users where email like '%@demo.example.com')
   or created_by in (select id from auth.users where email like '%@demo.example.com');
update public.profiles set sales_rep_id = null where sales_rep_id in (select id from auth.users where email like '%@demo.example.com');
delete from auth.users where email like '%@demo.example.com';
commit;
