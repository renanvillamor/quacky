-- Habits: things people are cutting out (soft drinks, alcohol...). Each habit counts
-- the time since the last slip. A streak is one row: it starts when tracking starts
-- or after a slip, and ends at the next slip or when tracking stops. The current
-- streak is the one with ended_at null; the best streak is the longest row.

create table public.habit_streaks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Id the streak had on the device. Makes uploading guest habits safe to retry.
  client_id uuid,
  -- Keep in step with HABITS in features/habits/catalog.ts.
  kind text not null constraint habit_streaks_kind check (
    kind in ('sugary_drinks', 'soft_drinks', 'alcohol', 'sweets', 'junk_food', 'late_snacks', 'smoking')
  ),
  started_at timestamptz not null,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  constraint habit_streaks_end_after_start check (ended_at is null or ended_at >= started_at),
  constraint habit_streaks_client_id_unique unique (user_id, client_id)
);

-- One running streak per habit.
create unique index habit_streaks_one_active on public.habit_streaks (user_id, kind) where ended_at is null;
create index habit_streaks_user_kind on public.habit_streaks (user_id, kind, started_at);

-- Times can't be in the future (allowing for clock drift).
create function private.prepare_habit_streak() returns trigger
language plpgsql as $$
begin
  if new.started_at > now() + interval '5 minutes'
     or (new.ended_at is not null and new.ended_at > now() + interval '5 minutes') then
    raise exception 'habit times cannot be in the future' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger habit_streaks_prepare before insert or update on public.habit_streaks
  for each row execute function private.prepare_habit_streak();

-- ---------------------------------------------------------------------------
-- Access: read your own rows. All changes go through the functions below, so a
-- reset (end one streak, start the next) is always one step.
-- ---------------------------------------------------------------------------

alter table public.habit_streaks enable row level security;
revoke all on public.habit_streaks from public, anon, authenticated;
grant select on public.habit_streaks to authenticated;

create policy habit_streaks_read_own on public.habit_streaks
  for select to authenticated using (user_id = (select auth.uid()));

-- Start tracking a habit. Does nothing if it is already running.
create function public.start_habit(p_kind text)
returns setof public.habit_streaks
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := private.require_user();
begin
  return query
    insert into public.habit_streaks (user_id, client_id, kind, started_at)
    values (uid, gen_random_uuid(), p_kind, now())
    on conflict (user_id, kind) where ended_at is null do nothing
    returning *;
  if not found then
    return query select * from public.habit_streaks where user_id = uid and kind = p_kind and ended_at is null;
  end if;
end $$;

-- A slip: end the running streak now and start the next one.
create function public.reset_habit(p_kind text)
returns setof public.habit_streaks
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := private.require_user();
begin
  update public.habit_streaks set ended_at = now()
    where user_id = uid and kind = p_kind and ended_at is null;
  if not found then
    raise exception 'that habit isn''t being tracked' using errcode = 'no_data_found';
  end if;
  return query
    insert into public.habit_streaks (user_id, client_id, kind, started_at)
    values (uid, gen_random_uuid(), p_kind, now())
    returning *;
end $$;

-- Stop tracking. Past streaks are kept, so the best streak survives a restart.
create function public.stop_habit(p_kind text)
returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := private.require_user();
begin
  update public.habit_streaks set ended_at = now()
    where user_id = uid and kind = p_kind and ended_at is null;
end $$;

-- Adds the guest's habit streaks to the account at sign-in.
--   * Already uploaded (same client_id): skipped, so retries are safe.
--   * The account's running streak wins over the phone's. If the phone's started
--     earlier, it is kept as a finished streak ending where the account's began.
--   * Streaks that overlap ones already in the account are skipped.
create function public.import_guest_habits(p_streaks jsonb)
returns integer
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := private.require_user();
  s record;
  v_end timestamptz;
  account_start timestamptz;
  n integer := 0;
begin
  for s in
    select * from jsonb_to_recordset(coalesce(p_streaks, '[]'::jsonb))
      as x(client_id uuid, kind text, started_at timestamptz, ended_at timestamptz)
    order by started_at
  loop
    continue when exists (select 1 from public.habit_streaks h where h.user_id = uid and h.client_id = s.client_id);

    v_end := s.ended_at;
    if v_end is null then
      select h.started_at into account_start from public.habit_streaks h
        where h.user_id = uid and h.kind = s.kind and h.ended_at is null;
      if account_start is not null then
        continue when s.started_at >= account_start;
        v_end := account_start;
      end if;
    end if;

    continue when exists (
      select 1 from public.habit_streaks h
      where h.user_id = uid and h.kind = s.kind
        and tstzrange(h.started_at, coalesce(h.ended_at, 'infinity'), '[)')
            && tstzrange(s.started_at, coalesce(v_end, 'infinity'), '[)')
    );

    insert into public.habit_streaks (user_id, client_id, kind, started_at, ended_at)
    values (uid, s.client_id, s.kind, s.started_at, v_end);
    n := n + 1;
  end loop;
  return n;
end $$;

revoke all on function
  private.prepare_habit_streak(),
  public.start_habit(text),
  public.reset_habit(text),
  public.stop_habit(text),
  public.import_guest_habits(jsonb)
from public, anon, authenticated;

grant execute on function
  public.start_habit(text),
  public.reset_habit(text),
  public.stop_habit(text),
  public.import_guest_habits(jsonb)
to authenticated;
