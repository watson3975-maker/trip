-- EOY Trip app: day plan changes made on the road (Dec 2026)
-- A change to one day's plan, set here so it reaches both phones without rebuilding the trip vault.
-- The app keeps the vault's stops before "from" and from "to" on, drops the ones in between (and any that
-- match "drop"), and puts these stops in their place. The words live only here, never in the public code.
-- Paste into Supabase > SQL Editor and press Run. It is safe to run again.

create table if not exists public.plan_patch (
  trip_hash  text not null,
  day        text not null,                       -- 2026-12-16
  patch      jsonb not null default '{}'::jsonb,  -- {from, to, drop, stops:[[time, name, note, tag]], title}
  updated_at timestamptz not null default now(),
  primary key (trip_hash, day)
);
alter table public.plan_patch enable row level security;
revoke all on public.plan_patch from anon, authenticated;

create or replace function public.plan_patch_pull(p_key text)
returns table (day text, patch jsonb)
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  return query
    select p.day, p.patch from public.plan_patch p
    where p.trip_hash = public.trip_hash(p_key)
    order by p.day limit 120;
end $$;

revoke all on function public.plan_patch_pull(text) from public;
grant execute on function public.plan_patch_pull(text) to anon, authenticated;
