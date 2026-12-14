-- EOY Trip app: to-do details (Dec 2026)
-- The exact steps for each to-do, shown when you tap it, and a done mark set on the server so it
-- reaches both phones. The words live only here, never in the public code.
-- Paste into Supabase > SQL Editor and press Run. It is safe to run again.

create table if not exists public.todo_info (
  trip_hash  text not null,
  id         text not null,      -- the to-do's id, like td-vjw
  steps      jsonb not null default '[]'::jsonb,  -- ["first step", "second step"]
  done       boolean,            -- null: leave it as it is; true or false: set it on both phones
  done_note  text,               -- why it is done
  updated_at timestamptz not null default now(),
  primary key (trip_hash, id)
);
alter table public.todo_info enable row level security;
revoke all on public.todo_info from anon, authenticated;

create or replace function public.todo_info_pull(p_key text)
returns table (id text, steps jsonb, done boolean, done_note text)
language plpgsql security definer
set search_path = public, extensions
as $$
begin
  if p_key is null or length(p_key) < 12 then raise exception 'bad key'; end if;
  return query
    select t.id, t.steps, t.done, t.done_note from public.todo_info t
    where t.trip_hash = public.trip_hash(p_key)
    order by t.id limit 300;
end $$;

revoke all on function public.todo_info_pull(text) from public;
grant execute on function public.todo_info_pull(text) to anon, authenticated;
