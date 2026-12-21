-- Run once in Supabase SQL Editor before using the feature.
create table if not exists public.client_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device text not null,
  system text,
  brand text check (char_length(brand) <= 100),
  model text check (char_length(model) <= 150),
  created_at timestamptz not null default now()
);
create index if not exists client_devices_user_id_idx on public.client_devices(user_id);
alter table public.client_devices enable row level security;
create policy "Own devices select" on public.client_devices for select to authenticated using (auth.uid() = user_id);
create policy "Own devices insert" on public.client_devices for insert to authenticated with check (auth.uid() = user_id);
create policy "Own devices update" on public.client_devices for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Own devices delete" on public.client_devices for delete to authenticated using (auth.uid() = user_id);
grant select, insert, update, delete on public.client_devices to authenticated;
