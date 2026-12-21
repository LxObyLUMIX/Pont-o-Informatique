-- Run once in Supabase SQL Editor as project owner. Review before deployment.
begin;
create table if not exists public.ponto_slots (
 id uuid primary key default gen_random_uuid(),
 starts_at timestamptz not null unique,
 enabled boolean not null default true
);
create table if not exists public.ponto_bookings (
 id uuid primary key default gen_random_uuid(),
 slot_id uuid not null references public.ponto_slots(id),
 user_id uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 status text not null default 'pending' check (status in ('pending','accepted','cancelled','completed'))
);
create unique index if not exists ponto_one_active_booking on public.ponto_bookings(slot_id) where status <> 'cancelled';
create table if not exists public.ponto_services (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 description text not null default '',
 price text not null default '',
 active boolean not null default true
);
insert into public.ponto_services(title,description)
values
 ('Dépannage informatique','Étude et dépannage de votre équipement.'),
 ('Systèmes','Installation et accompagnement Windows et Linux.'),
 ('Optimisation','Amélioration des performances de votre ordinateur.'),
 ('Réseaux et périphériques','Configuration du réseau et des périphériques.'),
 ('Création web','Étude de votre projet de site web.');
create or replace function public.ponto_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
revoke all on function public.ponto_is_admin() from public;
grant execute on function public.ponto_is_admin() to authenticated;
alter table public.ponto_slots enable row level security;
alter table public.ponto_bookings enable row level security;
alter table public.ponto_services enable row level security;
grant select on public.ponto_slots, public.ponto_services to anon, authenticated;
grant select on public.ponto_bookings to authenticated;
grant insert, update, delete on public.ponto_slots, public.ponto_services to authenticated;
grant update on public.ponto_bookings to authenticated;
create policy ponto_slots_read on public.ponto_slots for select using (enabled);
create policy ponto_slots_admin_read on public.ponto_slots for select to authenticated using (public.ponto_is_admin());
create policy ponto_slots_admin on public.ponto_slots for all to authenticated using (public.ponto_is_admin()) with check (public.ponto_is_admin());
create policy ponto_services_read on public.ponto_services for select using (active);
create policy ponto_services_admin_read on public.ponto_services for select to authenticated using (public.ponto_is_admin());
create policy ponto_services_admin on public.ponto_services for all to authenticated using (public.ponto_is_admin()) with check (public.ponto_is_admin());
create policy ponto_bookings_read on public.ponto_bookings for select to authenticated using (user_id = auth.uid() or public.ponto_is_admin());
create policy ponto_bookings_admin on public.ponto_bookings for update to authenticated using (public.ponto_is_admin()) with check (public.ponto_is_admin());
-- Reserve a single future slot atomically. The unique index prevents double booking.
create or replace function public.ponto_book_slot(p_slot uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.ponto_slots; result uuid;
begin
 if auth.uid() is null then raise exception 'Connexion requise'; end if;
 select * into s from public.ponto_slots where id = p_slot for update;
 if not found or not s.enabled or s.starts_at <= now() then raise exception 'Créneau indisponible'; end if;
 insert into public.ponto_bookings(slot_id,user_id) values(p_slot,auth.uid()) returning id into result;
 return result;
end $$;
revoke all on function public.ponto_book_slot(uuid) from public;
grant execute on function public.ponto_book_slot(uuid) to authenticated;
create or replace function public.ponto_available_slots()
returns table(id uuid, starts_at timestamptz)
language sql stable security definer set search_path = '' as $$
 select s.id,s.starts_at from public.ponto_slots s
 where s.enabled and s.starts_at > now()
 and not exists(select 1 from public.ponto_bookings b where b.slot_id=s.id and b.status <> 'cancelled')
 order by s.starts_at;
$$;
revoke all on function public.ponto_available_slots() from public;
grant execute on function public.ponto_available_slots() to anon, authenticated;
commit;
