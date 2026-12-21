-- Run in Supabase SQL Editor after the initial devices setup.
alter table public.client_devices add column if not exists nickname text check (char_length(nickname) <= 80);
