-- Quacky v1 schema: profiles, fasts, challenges, challenge participants.

create extension if not exists citext with schema extensions;

-- Internal helpers live here. This schema is not exposed through the API.
create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Shared lists
-- ---------------------------------------------------------------------------

create domain public.protocol_label as text
  check (value in ('12:12', '14:10', '16:8', '18:6', '20:4', 'OMAD', 'custom'));

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  -- Set at sign-up (see handle_new_user). citext makes uniqueness ignore case; the
  -- format check casts to text because citext regex matching is case-insensitive.
  username extensions.citext not null unique
    constraint profiles_username_format check (username::text ~ '^[a-z0-9_]{3,20}$'),
  avatar_url text,
  fasting_hours integer not null default 16 constraint profiles_fasting_hours_min check (fasting_hours >= 1),
  protocol_label public.protocol_label not null default '16:8',
  theme_preference text not null default 'system'
    constraint profiles_theme check (theme_preference in ('system', 'light', 'dark')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function private.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Usernames are permanent in v1: sign-in uses them, so a change would lock the account out.
create function private.lock_username() returns trigger
language plpgsql as $$
begin
  if new.username is distinct from old.username then
    raise exception 'username cannot be changed' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger profiles_lock_username before update of username on public.profiles
  for each row execute function private.lock_username();

-- Every auth user gets a profile row. Accounts use a username and password: the app
-- signs up "<username>@<internal domain>" (no email is ever sent there), so the
-- username is the address's local part. Anything that isn't a valid username is
-- rejected, which also rejects the sign-up.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_username text := lower(split_part(coalesce(new.email, ''), '@', 1));
begin
  if v_username !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'invalid username' using errcode = 'check_violation';
  end if;
  insert into public.profiles (id, username) values (new.id, v_username) on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- fasts
-- ---------------------------------------------------------------------------

create table public.fasts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Id the fast had on the device. Makes uploading guest fasts safe to retry.
  client_id uuid,
  started_at timestamptz not null,
  ended_at timestamptz,
  -- The goal copied from the profile when the fast started (brief §3).
  target_hours integer not null constraint fasts_target_min check (target_hours >= 1),
  -- Derived from started_at + start_timezone by a trigger (brief §5 day attribution).
  start_local_date date not null,
  start_timezone text not null,
  created_at timestamptz not null default now(),
  constraint fasts_end_after_start check (ended_at is null or ended_at > started_at),
  constraint fasts_client_id_unique unique (user_id, client_id)
);

-- Only one active fast per user (brief §4).
create unique index fasts_one_active_per_user on public.fasts (user_id) where ended_at is null;
-- Reports and personal stats: a user's fasts by day.
create index fasts_user_day on public.fasts (user_id, start_local_date);
-- Leaderboards: completed fasts by day across users.
create index fasts_completed_day on public.fasts (start_local_date, user_id) where ended_at is not null;

create function private.prepare_fast() returns trigger
language plpgsql as $$
begin
  -- Rejects unknown zone names (raises invalid_parameter_value).
  new.start_local_date := (new.started_at at time zone new.start_timezone)::date;

  -- A little slack for device clock drift, but no fasts from the future.
  if new.started_at > now() + interval '5 minutes' then
    raise exception 'a fast cannot start in the future' using errcode = 'check_violation';
  end if;
  if new.ended_at is not null and new.ended_at > now() + interval '5 minutes' then
    raise exception 'a fast cannot end in the future' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger fasts_prepare before insert or update on public.fasts
  for each row execute function private.prepare_fast();

-- ---------------------------------------------------------------------------
-- challenges
-- ---------------------------------------------------------------------------

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  name text not null constraint challenges_name_length check (char_length(btrim(name)) between 1 and 60),
  target_hours integer not null constraint challenges_target_min check (target_hours >= 1),
  protocol_label public.protocol_label not null,
  start_date date not null,
  end_date date not null,
  -- 8 characters without look-alikes (no 0, O, 1, I or L).
  invite_code text not null unique
    constraint challenges_invite_code_format check (invite_code ~ '^[A-HJKMNP-Z2-9]{8}$'),
  created_at timestamptz not null default now(),
  constraint challenges_dates check (end_date >= start_date)
);

create table public.challenge_participants (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null constraint participants_status check (status in ('invited', 'joined', 'declined')),
  invited_by uuid references public.profiles (id) on delete set null,
  invited_at timestamptz,
  joined_at timestamptz,
  primary key (challenge_id, user_id),
  constraint participants_joined_at check (status <> 'joined' or joined_at is not null)
);

create index challenge_participants_user on public.challenge_participants (user_id, status);
