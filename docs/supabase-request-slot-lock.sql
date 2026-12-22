-- Run once in Supabase SQL Editor as project owner, before using the updated site.
-- Links existing requests using the UTC slot recorded in their details.
begin;
alter table public.requests add column if not exists slot_id uuid references public.ponto_slots(id);
update public.requests r
set slot_id = s.id
from public.ponto_slots s
where r.slot_id is null
  and substring(r.details from 'Créneau proposé souhaité \(UTC\) : ([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?Z)')::timestamptz = s.starts_at;
-- If duplicate accepted requests already exist, resolve them before running.
create unique index if not exists ponto_one_accepted_request_per_slot
on public.requests(slot_id) where status in ('accepted','completed') and slot_id is not null;
create or replace function public.ponto_validate_request_slot() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status in ('accepted','completed') then
    if new.slot_id is null then
      raise exception 'Aucun créneau associé à cette demande';
    end if;
    if tg_op = 'INSERT' or old.status not in ('accepted','completed') or old.slot_id is distinct from new.slot_id then
      perform 1 from public.ponto_slots where id = new.slot_id and enabled and starts_at > now() for update;
      if not found then raise exception 'Créneau indisponible'; end if;
      if exists (select 1 from public.ponto_bookings where slot_id = new.slot_id and status <> 'cancelled') then
        raise exception 'Créneau déjà réservé';
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists ponto_validate_request_slot on public.requests;
create trigger ponto_validate_request_slot before insert or update on public.requests
for each row execute function public.ponto_validate_request_slot();
create or replace function public.ponto_available_slots()
returns table(id uuid, starts_at timestamptz)
language sql stable security definer set search_path = '' as $$
 select s.id,s.starts_at from public.ponto_slots s
 where s.enabled and s.starts_at > now()
 and not exists(select 1 from public.ponto_bookings b where b.slot_id=s.id and b.status <> 'cancelled')
 and not exists(select 1 from public.requests r where r.slot_id=s.id and r.status in ('accepted','completed'))
 order by s.starts_at;
$$;
revoke all on function public.ponto_available_slots() from public;
grant execute on function public.ponto_available_slots() to anon, authenticated;
-- Also prevent the older booking RPC from taking a slot held by a request.
create or replace function public.ponto_validate_booking_slot() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status <> 'cancelled' then
    perform 1 from public.ponto_slots where id = new.slot_id and enabled and starts_at > now() for update;
    if not found then raise exception 'Créneau indisponible'; end if;
    if exists (select 1 from public.requests where slot_id = new.slot_id and status in ('accepted','completed')) then
      raise exception 'Créneau déjà réservé';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists ponto_validate_booking_slot on public.ponto_bookings;
create trigger ponto_validate_booking_slot before insert or update on public.ponto_bookings
for each row execute function public.ponto_validate_booking_slot();
commit;
