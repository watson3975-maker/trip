-- World Tour app: spending that belongs to one person only (Dec 2026)
-- Lines for "My budget", for example a finished part of the trip added up. Kept apart from the shared expenses:
-- each phone asks for its own profile only, so one person's lines never reach the other phone.
-- Paste into Supabase > SQL Editor and press Run. It is safe to run again.

create table if not exists public.own_spend (
  trip_hash  text not null,
  profile    text not null check (profile in ('phil', 'sam')),
  id         text not null,
  data       jsonb not null default '{}'::jsonb,  -- {what, cat, amt (A$), date}
  updated_at timestamptz not null default now(),
  primary key (trip_hash, profile, id)
);
alter table public.own_spend enable row level security;
revoke all on public.own_spend from anon, authenticated;

create or replace function public.own_spend_pull(p_key text, p_profile text)
returns table (id text, profile text, data jsonb)
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  return query
    select o.id, o.profile, o.data from public.own_spend o
    where o.trip_hash = public.trip_hash(p_key) and o.profile = p_profile
    order by o.updated_at, o.id limit 60;
end $$;

create or replace function public.own_spend_drop(p_key text, p_profile text, p_id text)
returns boolean
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  delete from public.own_spend o
    where o.trip_hash = public.trip_hash(p_key) and o.profile = p_profile and o.id = p_id;
  return found;
end $$;

revoke all on function public.own_spend_pull(text, text) from public;
revoke all on function public.own_spend_drop(text, text, text) from public;
grant execute on function public.own_spend_pull(text, text) to anon, authenticated;
grant execute on function public.own_spend_drop(text, text, text) to anon, authenticated;
