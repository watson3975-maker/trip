-- EOY Trip app: the Cape Town planner (Dec 25 2026)
-- What you pick for each day, shared by both phones, and the planner's private settings (day = 'cfg':
-- where you sleep, evenings that are taken, slow mornings). None of that belongs in the public code.
-- The newest change of a day wins. Paste into Supabase > SQL Editor and press Run. It is safe to run again.

create table if not exists public.trip_days (
  trip_hash  text not null,
  day        text not null,                       -- 2026-12-26, or cfg
  data       jsonb not null default '{}'::jsonb,  -- {picks:[id], order:[id], man, start, end, pins:{id:min}, drive}
  at         bigint not null default 0,           -- when the phone made the change, in ms
  updated_at timestamptz not null default now(),
  primary key (trip_hash, day)
);
alter table public.trip_days enable row level security;
revoke all on public.trip_days from anon, authenticated;

create or replace function public.trip_days_pull(p_key text)
returns table (day text, data jsonb, at bigint)
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  return query
    select d.day, d.data, d.at from public.trip_days d
    where d.trip_hash = public.trip_hash(p_key)
    order by d.day limit 120;
end $$;

create or replace function public.trip_days_push(p_key text, p_day text, p_data jsonb, p_at bigint)
returns bigint
language plpgsql security definer
set search_path = public, extensions
as $$
declare h text; r bigint;
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  if p_day !~ '^(20\d\d-\d\d-\d\d|cfg)$' then raise exception 'bad day'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 8000 then raise exception 'bad data'; end if;
  h := public.trip_hash(p_key);
  -- only a trip that is already here can save, so the open key can't fill the table with others
  if not exists (select 1 from public.trip_days d where d.trip_hash = h) then raise exception 'unknown trip'; end if;
  if (select count(*) from public.trip_days d where d.trip_hash = h) > 200 then raise exception 'too many days'; end if;
  insert into public.trip_days as d (trip_hash, day, data, at) values (h, p_day, p_data, least(p_at, (extract(epoch from now()) * 1000)::bigint + 60000))
  on conflict (trip_hash, day) do update set data = excluded.data, at = excluded.at, updated_at = now()
  where d.at < excluded.at;
  select d.at into r from public.trip_days d where d.trip_hash = h and d.day = p_day;
  return r;
end $$;

revoke all on function public.trip_days_pull(text) from public;
revoke all on function public.trip_days_push(text, text, jsonb, bigint) from public;
grant execute on function public.trip_days_pull(text) to anon, authenticated;
grant execute on function public.trip_days_push(text, text, jsonb, bigint) to anon, authenticated;
