-- EOY Trip app: receipt photos for shared expenses
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run. Safe to run again.
-- It adds one table and two functions next to the ones from schema.sql. Same rules as before:
-- nothing is readable with the public key directly, every call needs the trip key, and only its hash is stored.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.split_receipts (
  trip_hash  text not null,
  id         text not null,
  data       text not null,
  updated_at timestamptz not null default now(),
  primary key (trip_hash, id)
);
alter table public.split_receipts enable row level security;
revoke all on public.split_receipts from anon, authenticated;

-- The app sends a photo already shrunk to a JPEG data URL (usually 100 to 300 KB).
create or replace function public.receipt_put(p_key text, p_id text, p_data text)
returns boolean
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  if coalesce(p_id, '') !~ '^[A-Za-z0-9_-]{4,80}$' then raise exception 'bad id'; end if;
  if p_data is null or left(p_data, 11) <> 'data:image/' or length(p_data) > 3000000 then raise exception 'bad image'; end if;
  insert into public.split_receipts (trip_hash, id, data)
    values (public.trip_hash(p_key), p_id, p_data)
  on conflict (trip_hash, id) do update set data = excluded.data, updated_at = now();
  return true;
end $$;

create or replace function public.receipt_get(p_key text, p_id text)
returns text
language plpgsql security definer
set search_path = public, extensions
as $$
declare d text;
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  select r.data into d from public.split_receipts r
    where r.trip_hash = public.trip_hash(p_key) and r.id = p_id;
  return d;
end $$;

revoke all on function public.receipt_put(text, text, text), public.receipt_get(text, text) from public;
grant execute on function public.receipt_put(text, text, text), public.receipt_get(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
