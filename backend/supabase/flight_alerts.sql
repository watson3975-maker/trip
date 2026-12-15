-- EOY Trip app: flight alerts (2.19, Dec 2026)
-- A server job (the flight-alerts function, run every 10 minutes by pg_cron, see flight_alerts_cron.sql)
-- watches each upcoming flight and sends a push to the iPhone app when the gate, terminal or time changes,
-- when a flight is cancelled, when boarding is near, and when it is time to leave for the airport.
--
-- What a phone sends: only the flights it wants watched (flight number and date), a profile id
-- ("main" or "sam") and its push token. Nothing else from the encrypted trip file.
-- Paste into Supabase > SQL Editor and press Run. It is safe to run again. Needs schema.sql and proxy.sql first.

-- iPhones that get pushes: one row per APNs device token
create table if not exists public.push_devices (
  token      text primary key,               -- APNs device token, hex
  trip_hash  text not null,
  profile    text not null,                  -- 'main' or 'sam'
  alerts_on  boolean not null default true,  -- the Flight alerts switch in Tools, Settings
  sandbox    boolean,                        -- null until APNs has taken it: true for an Xcode debug build
  updated_at timestamptz not null default now()
);
create index if not exists push_devices_trip on public.push_devices (trip_hash, profile);

-- which profile wants which flight watched
create table if not exists public.flight_watch (
  trip_hash  text not null,
  profile    text not null,
  no         text not null,                  -- 'KE123'
  date       date not null,                  -- local departure date, as on the booking
  updated_at timestamptz not null default now(),
  primary key (trip_hash, profile, no, date)
);

-- one row per flight: the last status seen and what travellers were last told, so an alert fires only on a
-- change and never twice; next_at paces the lookups (every 10 min within 24 h of departure, rarely before)
create table if not exists public.flight_track (
  trip_hash  text not null,
  no         text not null,
  date       date not null,
  snap       jsonb,                          -- last status seen (gate, terminal, times, status)
  told       jsonb,                          -- last gate, terminal and time sent, and which nudges went out
  next_at    timestamptz not null default now(),
  checked_at timestamptz,
  done       boolean not null default false, -- departed, cancelled or past: no more lookups
  primary key (trip_hash, no, date)
);
create index if not exists flight_track_due on public.flight_track (next_at) where not done;

-- every alert sent, so the app can show what changed as a banner on Today, even without pushes
create table if not exists public.flight_alert_log (
  id         bigserial primary key,
  trip_hash  text not null,
  no         text not null,
  date       date not null,
  kind       text not null,                  -- gate, term, time, cancel, board, leave
  title      text not null,
  body       text not null,
  at         timestamptz not null default now()
);
create index if not exists flight_alert_log_trip on public.flight_alert_log (trip_hash, id);

-- when the job last ran, so a phone can tell whether the server is watching
create table if not exists public.flight_alert_job (
  id      integer primary key default 1 check (id = 1),
  ran_at  timestamptz not null default now(),
  note    text
);

alter table public.push_devices enable row level security;
alter table public.flight_watch enable row level security;
alter table public.flight_track enable row level security;
alter table public.flight_alert_log enable row level security;
alter table public.flight_alert_job enable row level security;
revoke all on public.push_devices, public.flight_watch, public.flight_track, public.flight_alert_log, public.flight_alert_job from anon, authenticated;
grant select, insert, update, delete on public.push_devices, public.flight_watch, public.flight_track, public.flight_alert_log, public.flight_alert_job to service_role;
grant usage, select on sequence public.flight_alert_log_id_seq to service_role;

-- The phone says which flights it wants watched, with its push token when it has one (the browser has none).
-- p_flights: [{"no": "KE123", "date": "2026-12-20"}, ...]. With p_on false, the profile's watches are dropped
-- and its devices stop getting alerts. Returns how many flights are watched and when the job last ran.
create or replace function public.flight_alerts_register(p_key text, p_profile text, p_on boolean, p_token text, p_flights jsonb)
returns jsonb
language plpgsql security definer
set search_path = public, extensions
as $$
declare h text; r jsonb; v_no text; v_date date; keep text[] := '{}'; n integer;
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  if p_profile is null or p_profile !~ '^[a-z0-9_-]{1,24}$' then raise exception 'bad profile'; end if;
  if p_token is not null and p_token !~ '^[0-9a-f]{32,200}$' then raise exception 'bad token'; end if;
  if jsonb_typeof(coalesce(p_flights, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_flights, '[]'::jsonb)) > 40 then raise exception 'bad flights'; end if;
  h := public.trip_hash(p_key);

  if p_token is not null then
    insert into push_devices as d (token, trip_hash, profile, alerts_on, updated_at)
      values (p_token, h, p_profile, coalesce(p_on, false), now())
    on conflict (token) do update set trip_hash = excluded.trip_hash, profile = excluded.profile,
      alerts_on = excluded.alerts_on, updated_at = now();
  end if;

  if coalesce(p_on, false) then
    for r in select * from jsonb_array_elements(coalesce(p_flights, '[]'::jsonb)) loop
      v_no := upper(coalesce(r->>'no', ''));
      if v_no !~ '^[A-Z0-9]{2}\d{1,4}$' or coalesce(r->>'date', '') !~ '^\d{4}-\d{2}-\d{2}$' then continue; end if;
      v_date := (r->>'date')::date;
      if v_date < current_date - 1 or v_date > current_date + 400 then continue; end if;
      keep := keep || (v_no || '|' || v_date::text);
      insert into flight_watch (trip_hash, profile, no, date) values (h, p_profile, v_no, v_date)
        on conflict (trip_hash, profile, no, date) do update set updated_at = now();
      -- first look two days before the date (or now, when nearer)
      insert into flight_track (trip_hash, no, date, next_at)
        values (h, v_no, v_date, greatest(now(), (v_date - 2)::timestamptz))
        on conflict (trip_hash, no, date) do nothing;
    end loop;
  end if;
  delete from flight_watch w where w.trip_hash = h and w.profile = p_profile and not ((w.no || '|' || w.date::text) = any (keep));

  select count(*) into n from flight_watch w where w.trip_hash = h and w.profile = p_profile;
  return jsonb_build_object('watching', n, 'job_at', (select ran_at from flight_alert_job where id = 1));
end $$;

-- Alerts for this profile's flights since p_since (the highest id the phone has seen), for the banner on Today.
create or replace function public.flight_alerts_pull(p_key text, p_profile text, p_since bigint default 0)
returns table (id bigint, no text, date date, kind text, title text, body text, at timestamptz)
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  return query
    select l.id, l.no, l.date, l.kind, l.title, l.body, l.at from flight_alert_log l
    where l.trip_hash = public.trip_hash(p_key) and l.id > coalesce(p_since, 0) and l.at > now() - interval '3 days'
      and exists (select 1 from flight_watch w where w.trip_hash = l.trip_hash and w.profile = p_profile and w.no = l.no and w.date = l.date)
    order by l.id limit 30;
end $$;

revoke all on function public.flight_alerts_register(text, text, boolean, text, jsonb), public.flight_alerts_pull(text, text, bigint) from public;
grant execute on function public.flight_alerts_register(text, text, boolean, text, jsonb), public.flight_alerts_pull(text, text, bigint) to anon, authenticated;
