-- EOY Trip app: day notes (Dec 2026)
-- A short card that shows at the top of Today on one day, for one person or for both
-- (for example what to wear on a flight day). The words live only here, never in the public code.
-- Paste into Supabase > SQL Editor and press Run. It is safe to run again.

create table if not exists public.trip_notes (
  id         uuid primary key default gen_random_uuid(),
  trip_hash  text not null,
  who        text,             -- 'Philipp' or 'Sam'; null shows on both phones
  day        date not null,    -- the day it shows (phone's own date); it also shows the evening before
  title      text not null,
  body       jsonb not null default '{}'::jsonb,  -- {"sections": [{"icon": "...", "title": "...", "text": "..."}], "foot": "..."}
  created_at timestamptz not null default now()
);
create index if not exists trip_notes_day on public.trip_notes (trip_hash, day);
alter table public.trip_notes enable row level security;
revoke all on public.trip_notes from anon, authenticated;

create or replace function public.notes_pull(p_key text)
returns table (id uuid, who text, day date, title text, body jsonb)
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  return query
    select n.id, n.who, n.day, n.title, n.body from public.trip_notes n
    where n.trip_hash = public.trip_hash(p_key) and n.day >= current_date - 2
    order by n.day, n.created_at limit 30;
end $$;

revoke all on function public.notes_pull(text) from public;
grant execute on function public.notes_pull(text) to anon, authenticated;
