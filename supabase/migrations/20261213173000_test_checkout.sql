begin;
-- Keep fulfillment information outside the public menu and out of provider receipts.
alter table public.orders add column details jsonb not null default '{}';
alter table public.orders add column discount_paise integer not null default 0 check(discount_paise>=0);
alter table public.menu_items add column stock integer check (stock>=0);
grant select,update,insert on public.orders,public.order_items,public.payments,public.menu_items to service_role;
grant select on public.cuisines to service_role;
grant usage on sequence public.order_items_id_seq, public.menu_items_id_seq to service_role;

create function public.create_test_order(p_id uuid,p_user uuid,p_mode text,p_details jsonb,p_total integer,p_discount integer,p_lines jsonb,p_provider text)
returns void language plpgsql set search_path='' as $$
declare line jsonb; dish public.menu_items; n integer;
begin
perform pg_advisory_xact_lock(hashtextextended(p_user::text,1));
if (select count(*) from public.orders where user_id=p_user and created_at>now()-interval '10 minutes')>=5 then raise exception 'Too many orders';end if;
insert into public.orders(id,user_id,fulfillment,details,total_paise,discount_paise)
values(p_id,p_user,p_mode,p_details,p_total,p_discount);
for line in select value from jsonb_array_elements(p_lines) order by (value->>'id')::bigint loop
 n:=(line->>'qty')::integer;
 select * into strict dish from public.menu_items where id=(line->>'id')::bigint and available for update;
 if dish.stock is not null and dish.stock<n then raise exception 'Stock unavailable';end if;
 insert into public.order_items(order_id,menu_item_id,dish_name,quantity,unit_price_paise,customization)
 values(p_id,dish.id,dish.name,n,(line->>'unit')::integer,jsonb_build_object('extra',line->>'extra','heat',line->>'heat'));
end loop;
insert into public.payments(order_id,provider_order_id,amount_paise) values(p_id,p_provider,p_total);
end $$;
create function public.capture_test_payment(p_provider text,p_payment text,p_amount integer)
returns boolean language plpgsql set search_path='' as $$
declare pay public.payments; item record; enough boolean:=true;
begin
select * into strict pay from public.payments where provider_order_id=p_provider for update;
if pay.amount_paise<>p_amount then raise exception 'Amount mismatch'; end if;
if pay.status='paid' and pay.provider_payment_id=p_payment then return false; end if;
if pay.status<>'pending' then raise exception 'Invalid payment state';end if;
update public.payments set status='paid',provider_payment_id=p_payment where id=pay.id;
for item in select m.id,m.stock,m.available from public.menu_items m where m.id in
(select menu_item_id from public.order_items where order_id=pay.order_id) order by m.id for update loop
 if not item.available or item.stock < (select sum(quantity) from public.order_items where order_id=pay.order_id and menu_item_id=item.id) then enough:=false;end if;
end loop;
-- A paid order with a stock conflict stays pending for staff review.
if enough then
 update public.menu_items m set stock=m.stock-q.n,available=m.stock>q.n from
 (select menu_item_id,sum(quantity)::integer n from public.order_items where order_id=pay.order_id group by menu_item_id) q
 where m.id=q.menu_item_id and m.stock is not null;
 update public.orders set status='confirmed' where id=pay.order_id and status='pending';
end if;
return true;
end $$;
revoke all on function public.create_test_order(uuid,uuid,text,jsonb,integer,integer,jsonb,text),public.capture_test_payment(text,text,integer) from public,anon,authenticated;
grant execute on function public.create_test_order(uuid,uuid,text,jsonb,integer,integer,jsonb,text),public.capture_test_payment(text,text,integer) to service_role;
commit;
