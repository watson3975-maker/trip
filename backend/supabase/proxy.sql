-- Usage counters and a short flight cache for the ai-proxy and flight-status functions (Dec 2026).
-- Only the functions (service role) touch these; the phones never read them directly.

create table if not exists public.proxy_use (
  kind   text not null,           -- 'ai', 'flight' or 'maps'
  bucket text not null,           -- 'm:2026-12-14T01:05', 'd:2026-12-14' or 'mo:2026-12'
  n      integer not null default 0,
  at     timestamptz not null default now(),
  primary key (kind, bucket)
);

create table if not exists public.flight_cache (
  k      text primary key,        -- 'KE123|2026-12-20'
  at     timestamptz not null default now(),
  status integer not null,
  body   text not null
);

alter table public.proxy_use enable row level security;
alter table public.flight_cache enable row level security;
revoke all on public.proxy_use, public.flight_cache from anon, authenticated;
grant select, insert, update, delete on public.proxy_use, public.flight_cache to service_role;

-- Takes one use of p_kind if it fits the limits (0 means no limit). Returns 'ok', or which limit is full.
create or replace function public.proxy_take(p_kind text, p_min integer, p_day integer, p_month integer)
returns text
language plpgsql security definer
set search_path = public
as $$
declare
  t  timestamptz := now();
  bm text := 'm:'  || to_char(t at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI');
  bd text := 'd:'  || to_char(t at time zone 'utc', 'YYYY-MM-DD');
  bo text := 'mo:' || to_char(t at time zone 'utc', 'YYYY-MM');
  c  integer;
begin
  if p_min > 0 then
    select n into c from proxy_use where kind = p_kind and bucket = bm;
    if coalesce(c, 0) >= p_min then return 'minute'; end if;
  end if;
  if p_day > 0 then
    select n into c from proxy_use where kind = p_kind and bucket = bd;
    if coalesce(c, 0) >= p_day then return 'day'; end if;
  end if;
  if p_month > 0 then
    select n into c from proxy_use where kind = p_kind and bucket = bo;
    if coalesce(c, 0) >= p_month then return 'month'; end if;
  end if;
  insert into proxy_use (kind, bucket, n, at) values (p_kind, bm, 1, t), (p_kind, bd, 1, t), (p_kind, bo, 1, t)
    on conflict (kind, bucket) do update set n = proxy_use.n + 1, at = excluded.at;
  delete from proxy_use where bucket like 'm:%' and at < t - interval '2 hours';
  return 'ok';
end $$;

revoke all on function public.proxy_take(text, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.proxy_take(text, integer, integer, integer) to service_role;
