-- EOY Trip app: Supabase setup
-- Paste this whole file into Supabase > SQL Editor > New query, then press Run.
-- It is safe to run again later.
--
-- How it works
-- * Nothing here is readable with the public (anon) key directly: RLS is on and there are no policies.
-- * The app talks only to the four functions below, and every call needs the trip key
--   (the random key you make in the app's Info screen). The database only ever stores a
--   SHA-256 hash of that key, so two trips never see each other's data.

create extension if not exists pgcrypto with schema extensions;

create sequence if not exists public.split_seq;

create table if not exists public.split_entries (
  trip_hash  text   not null,
  id         text   not null,
  data       jsonb  not null,
  at         bigint not null default 0,
  seq        bigint not null default nextval('public.split_seq'),
  updated_at timestamptz not null default now(),
  primary key (trip_hash, id)
);
create index if not exists split_entries_seq on public.split_entries (trip_hash, seq);

create table if not exists public.inbox (
  id          uuid primary key default gen_random_uuid(),
  trip_hash   text not null,
  received_at timestamptz not null default now(),
  sender      text,
  subject     text,
  parsed      jsonb not null default '{}'::jsonb,
  raw_text    text,
  state       text not null default 'new' check (state in ('new', 'done', 'dismissed'))
);
create index if not exists inbox_trip on public.inbox (trip_hash, state, received_at desc);

alter table public.split_entries enable row level security;
alter table public.inbox enable row level security;
-- the resend-inbound function writes with the service role key; newer projects give it no table rights by default
grant select, insert on table public.inbox to service_role;
revoke all on public.split_entries, public.inbox from anon, authenticated;

create or replace function public.trip_hash(p_key text)
returns text language sql immutable
set search_path = public, extensions
as $$ select encode(extensions.digest(coalesce(p_key, ''), 'sha256'), 'hex') $$;

-- Everything changed after p_since (a seq number). The app keeps the highest seq it has seen.
create or replace function public.split_pull(p_key text, p_since bigint default 0)
returns table (id text, data jsonb, seq bigint)
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  return query
    select e.id, e.data, e.seq from public.split_entries e
    where e.trip_hash = public.trip_hash(p_key) and e.seq > coalesce(p_since, 0)
    order by e.seq;
end $$;

-- p_entries: [{"id": "...", "data": {..., "at": <ms>}}, ...]
-- A row is only replaced when the incoming copy is newer (data.at), so two phones never undo each other.
create or replace function public.split_push(p_key text, p_entries jsonb)
returns bigint
language plpgsql security definer
set search_path = public, extensions
as $$
declare h text; n bigint := 0; r jsonb; v_at bigint;
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  if jsonb_typeof(p_entries) <> 'array' then raise exception 'entries must be an array'; end if;
  if jsonb_array_length(p_entries) > 2000 then raise exception 'too many entries'; end if;
  h := public.trip_hash(p_key);
  for r in select * from jsonb_array_elements(p_entries) loop
    if coalesce(r->>'id', '') = '' or jsonb_typeof(r->'data') <> 'object' then continue; end if;
    v_at := coalesce(floor((r->'data'->>'at')::numeric)::bigint, 0);
    insert into public.split_entries as e (trip_hash, id, data, at)
      values (h, r->>'id', r->'data', v_at)
    on conflict (trip_hash, id) do update
      set data = excluded.data, at = excluded.at, seq = nextval('public.split_seq'), updated_at = now()
      where e.at < excluded.at;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.inbox_pull(p_key text)
returns table (id uuid, received_at timestamptz, sender text, subject text, parsed jsonb, state text)
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  return query
    select i.id, i.received_at, i.sender, i.subject, i.parsed, i.state from public.inbox i
    where i.trip_hash = public.trip_hash(p_key) and i.state = 'new'
    order by i.received_at desc limit 50;
end $$;

create or replace function public.inbox_set(p_key text, p_id uuid, p_state text)
returns boolean
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_state not in ('new', 'done', 'dismissed') then raise exception 'bad state'; end if;
  update public.inbox set state = p_state
    where id = p_id and trip_hash = public.trip_hash(p_key);
  return found;
end $$;

revoke all on function public.split_pull(text, bigint), public.split_push(text, jsonb),
  public.inbox_pull(text), public.inbox_set(text, uuid, text) from public;
grant execute on function public.split_pull(text, bigint), public.split_push(text, jsonb),
  public.inbox_pull(text), public.inbox_set(text, uuid, text) to anon, authenticated;
