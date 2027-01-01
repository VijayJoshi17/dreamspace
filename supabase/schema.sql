-- Everything Dreamspace needs in a Supabase project. Run it in the SQL editor.
-- Running it again is safe and brings an older version up to date.

create table if not exists public.homes (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 64),
  -- The design, or null once it has been deleted. The row stays behind so that
  -- other devices can tell a deleted home from one they have yet to send.
  home jsonb,
  deleted boolean not null default false,
  -- Counts up with every change, so that no device overwrites what it has not seen.
  revision bigint not null default 1,
  updated_at timestamptz not null default now(),
  primary key (owner, id),
  constraint homes_content check (deleted = (home is null)),
  constraint homes_size check (home is null or octet_length(home::text) <= 10000000)
);

create or replace function public.homes_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  if new.deleted then
    new.home := null;
  end if;
  if tg_op = 'INSERT' then
    new.revision := 1;
  else
    new.revision := old.revision + 1;
  end if;
  if not new.deleted and (tg_op = 'INSERT' or old.deleted) then
    -- One at a time per person, or many at once could slip past the limit.
    perform pg_advisory_xact_lock(hashtextextended(new.owner::text, 0));
    if (select count(*) from public.homes h where h.owner = new.owner and not h.deleted) >= 200 then
      raise exception 'too many homes' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists homes_before_write on public.homes;
create trigger homes_before_write before insert or update on public.homes
  for each row execute function public.homes_before_write();

-- People only ever see and change their own homes.
alter table public.homes enable row level security;

drop policy if exists "read own homes" on public.homes;
create policy "read own homes" on public.homes
  for select to authenticated using (owner = (select auth.uid()));
drop policy if exists "add own homes" on public.homes;
create policy "add own homes" on public.homes
  for insert to authenticated with check (owner = (select auth.uid()));
drop policy if exists "change own homes" on public.homes;
create policy "change own homes" on public.homes
  for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

revoke all on public.homes from anon, authenticated;
grant select on public.homes to authenticated;
grant insert (id, home), update (home, deleted) on public.homes to authenticated;
