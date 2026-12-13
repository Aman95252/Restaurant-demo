-- Run only in an isolated test database with a synthetic auth.users table.
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
update public.menu_items set stock=5 where id=1;
set local role service_role;
select public.create_test_order('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','takeaway','{}',59800,0,'[{"id":1,"qty":2,"unit":29900,"heat":"Mild","extra":""}]','order_test');
do $$ begin
assert public.capture_test_payment('order_test','pay_test',59800);
assert not public.capture_test_payment('order_test','pay_test',59800);
assert (select stock from public.menu_items where id=1)=3;
assert (select status from public.orders limit 1)='confirmed';
assert not has_function_privilege('authenticated','public.capture_test_payment(text,text,integer)','execute');
assert not has_table_privilege('anon','public.orders','select');
end $$;
set local role authenticated;
set local app.uid='00000000-0000-4000-8000-000000000001';
do $$ declare slot timestamptz:=date_trunc('week',now())+interval '8 days 9 hours'; booking uuid;
begin
assert (select count(*) from public.orders)=1;
booking:=public.book_table(1,slot,2);
assert not exists(select from public.available_tables(slot,2) where id=1);
perform set_config('app.uid','00000000-0000-4000-8000-000000000002',true);
assert (select count(*) from public.orders)=0;
assert not public.cancel_reservation(booking);
begin perform public.book_table(1,slot,2); raise exception 'double booking';exception when exclusion_violation then null;end;
perform set_config('app.uid','00000000-0000-4000-8000-000000000001',true);
assert public.cancel_reservation(booking);
end $$;
rollback;
