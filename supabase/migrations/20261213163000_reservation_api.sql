begin;
create or replace function public.book_table(p_table_id bigint,p_starts_at timestamptz,p_guests integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_capacity integer; v_id uuid; v_local timestamp;
begin
if v_user is null then raise exception 'Authentication required'; end if;
if p_starts_at is null or p_guests is null or p_guests<1 or p_starts_at<now()+interval '30 minutes' or p_starts_at>now()+interval '30 days' then raise exception 'Invalid booking details'; end if;
v_local:=p_starts_at at time zone 'Asia/Kolkata';
if extract(isodow from v_local)=1 or v_local::time<time '12:00' or v_local::time>time '19:30' then raise exception 'Outside booking hours'; end if;
select capacity into v_capacity from public.restaurant_tables where id=p_table_id and active for update;
if v_capacity is null or p_guests>v_capacity then raise exception 'Table unavailable or insufficient capacity'; end if;
perform pg_advisory_xact_lock(hashtextextended(v_user::text,0));
if exists(select 1 from public.reservations where user_id=v_user and status in ('pending','confirmed') and tstzrange(starts_at,ends_at,'[)') && tstzrange(p_starts_at,p_starts_at+interval '90 minutes','[)')) then raise exception 'You already have an overlapping booking'; end if;
if (select count(*) from public.reservations where user_id=v_user and status in ('pending','confirmed') and starts_at>now())>=3 then raise exception 'Maximum active reservations reached'; end if;
insert into public.reservations(user_id,table_id,starts_at,ends_at,guests,status) values(v_user,p_table_id,p_starts_at,p_starts_at+interval '90 minutes',p_guests,'confirmed') returning id into v_id;
return v_id;
end $$;
revoke all on function public.book_table(bigint,timestamptz,integer) from public,anon,authenticated;
grant execute on function public.book_table(bigint,timestamptz,integer) to authenticated;
create or replace function public.cancel_reservation(p_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
if auth.uid() is null then raise exception 'Authentication required'; end if;
update public.reservations set status='cancelled' where id=p_id and user_id=auth.uid() and status in ('pending','confirmed') and starts_at>now();
return found;
end $$;
revoke all on function public.cancel_reservation(uuid) from public,anon,authenticated;
grant execute on function public.cancel_reservation(uuid) to authenticated;
create or replace function public.available_tables(p_starts_at timestamptz,p_guests integer) returns table(id bigint,label text,capacity integer) language sql stable security definer set search_path='' as $$
select t.id,t.label,t.capacity from public.restaurant_tables t where t.active and p_guests>0 and t.capacity>=p_guests and p_starts_at>=now()+interval '30 minutes' and p_starts_at<=now()+interval '30 days' and extract(isodow from p_starts_at at time zone 'Asia/Kolkata')<>1 and (p_starts_at at time zone 'Asia/Kolkata')::time between time '12:00' and time '19:30' and not exists(select 1 from public.reservations r where r.table_id=t.id and r.status in ('pending','confirmed') and tstzrange(r.starts_at,r.ends_at,'[)') && tstzrange(p_starts_at,p_starts_at+interval '90 minutes','[)')) order by t.capacity,t.id
$$;
revoke all on function public.available_tables(timestamptz,integer) from public,anon,authenticated;
grant execute on function public.available_tables(timestamptz,integer) to authenticated;
commit;