-- API functions (RPCs). Each checks the caller and returns only what it needs to.

-- Raises unless there is a signed-in caller; returns their id.
create function private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'sign in required' using errcode = 'insufficient_privilege';
  end if;
  return uid;
end $$;

-- A challenge accepts joins until its end date has passed everywhere on Earth
-- (UTC-12 is the last zone to finish a day).
create function private.challenge_open(p_end date) returns boolean
language sql stable set search_path = '' as $$
  select (now() at time zone 'Etc/GMT+12')::date <= p_end
$$;

-- ---------------------------------------------------------------------------
-- Profile
-- ---------------------------------------------------------------------------

create function public.get_my_profile()
returns table (
  id uuid, username text, avatar_url text, fasting_hours integer,
  protocol_label text, theme_preference text, created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username::text, p.avatar_url, p.fasting_hours,
         p.protocol_label::text, p.theme_preference, p.created_at
  from public.profiles p
  where p.id = private.require_user()
$$;

-- Prefix search on usernames for invites. Excludes the caller.
create function public.search_usernames(p_query text, p_limit integer default 20)
returns table (id uuid, username text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username::text, p.avatar_url
  from public.profiles p
  where private.require_user() is not null
    and length(btrim(p_query)) >= 1
    and p.username is not null
    and p.id <> (select auth.uid())
    -- Escape LIKE wildcards; '_' is a legal username character.
    and p.username::text like replace(replace(replace(lower(btrim(p_query)), '\', '\\'), '%', '\%'), '_', '\_') || '%'
  order by p.username
  limit least(greatest(p_limit, 1), 50)
$$;

-- ---------------------------------------------------------------------------
-- Fasts: upload guest fasts after sign-in (brief §2b.5)
-- ---------------------------------------------------------------------------

-- p_fasts: [{ client_id, started_at, ended_at|null, target_hours, start_timezone }]
-- p_keep_active: when both the device and the account have an active fast,
--   'device' deletes the account's active fast and uploads the device's;
--   'account' leaves the account's and drops the device's.
-- Fasts overlapping one already in the account are skipped. Re-running with the same
-- client ids is safe: already-uploaded fasts are not uploaded twice.
create function public.import_guest_fasts(p_fasts jsonb, p_keep_active text default null)
returns table (imported integer, skipped integer, already_uploaded integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := private.require_user();
  f record;
  n_imported integer := 0;
  n_skipped integer := 0;
  n_already integer := 0;
  has_account_active boolean;
begin
  if p_keep_active is not null and p_keep_active not in ('device', 'account') then
    raise exception 'p_keep_active must be device or account' using errcode = 'invalid_parameter_value';
  end if;

  select exists (select 1 from public.fasts where user_id = uid and ended_at is null)
    into has_account_active;

  if has_account_active
     and exists (select 1 from jsonb_array_elements(p_fasts) e where e->>'ended_at' is null) then
    if p_keep_active is null then
      raise exception 'both the device and the account have an active fast'
        using errcode = 'unique_violation', hint = 'choose_active_fast';
    elsif p_keep_active = 'device' then
      delete from public.fasts where user_id = uid and ended_at is null;
    end if;
  end if;

  for f in
    select (e->>'client_id')::uuid as client_id,
           (e->>'started_at')::timestamptz as started_at,
           (e->>'ended_at')::timestamptz as ended_at,
           (e->>'target_hours')::integer as target_hours,
           e->>'start_timezone' as start_timezone
    from jsonb_array_elements(p_fasts) e
    order by (e->>'started_at')::timestamptz
  loop
    if f.ended_at is null and has_account_active and p_keep_active = 'account' then
      n_skipped := n_skipped + 1;
      continue;
    end if;

    if exists (select 1 from public.fasts where user_id = uid and client_id = f.client_id) then
      n_already := n_already + 1;
      continue;
    end if;

    if exists (
      select 1 from public.fasts x
      where x.user_id = uid
        and tstzrange(x.started_at, coalesce(x.ended_at, 'infinity'::timestamptz))
            && tstzrange(f.started_at, coalesce(f.ended_at, 'infinity'::timestamptz))
    ) then
      n_skipped := n_skipped + 1;
      continue;
    end if;

    insert into public.fasts (user_id, client_id, started_at, ended_at, target_hours, start_local_date, start_timezone)
    values (uid, f.client_id, f.started_at, f.ended_at, f.target_hours, f.started_at::date, f.start_timezone);
    n_imported := n_imported + 1;
  end loop;

  return query select n_imported, n_skipped, n_already;
end $$;

-- ---------------------------------------------------------------------------
-- Personal reports (signed in)
-- ---------------------------------------------------------------------------

-- One row per day in [p_from, p_to]: hours of completed fasts that started that day,
-- the day status, and the highest goal among that day's fasts.
create function public.get_my_daily_hours(p_from date, p_to date)
returns table (day date, hours double precision, status text, target_hours integer)
language sql stable security definer set search_path = '' as $$
  with uid as (select private.require_user() as id),
  days as (
    select d::date as day from generate_series(p_from, least(p_to, p_from + 366), interval '1 day') d
  ),
  st as (
    select s.day, s.status from private.day_statuses(now(), (select id from uid)) s
  ),
  per_day as (
    select fa.start_local_date as day,
           sum(case when fa.ended_at is null then 0
                    else extract(epoch from fa.ended_at - fa.started_at) / 3600.0 end) as hours,
           max(fa.target_hours) as target_hours
    from public.fasts fa
    where fa.user_id = (select id from uid)
      and fa.start_local_date between p_from and p_to
    group by fa.start_local_date
  )
  select d.day,
         coalesce(pd.hours, 0)::double precision,
         coalesce(st.status, 'empty'),
         pd.target_hours
  from days d
  left join st on st.day = d.day
  left join per_day pd on pd.day = d.day
  order by d.day
$$;

-- Summary for a period. p_timezone is the device zone, which defines "today".
create function public.get_my_stats(p_from date, p_to date, p_timezone text)
returns table (current_streak integer, longest_streak integer, longest_fast_hours double precision)
language sql stable security definer set search_path = '' as $$
  select s.current_streak, s.longest_streak, s.longest_fast_hours
  from private.user_stats(now(), p_from, p_to, private.require_user(), p_timezone) s
$$;

-- ---------------------------------------------------------------------------
-- Global leaderboard (also open to guests, view-only)
-- ---------------------------------------------------------------------------

-- p_period: weekly | monthly | all_time, measured in the viewer's zone (p_timezone).
-- p_metric: longest_fast | longest_streak | current_streak.
-- Current streak is always as of each person's today, whatever the period.
-- Returns the requested page of people with a value above zero, plus the caller's
-- own row (is_me, pinned) after it when the caller is not on the page.
create function public.get_global_leaderboard(
  p_period text,
  p_metric text,
  p_timezone text default 'UTC',
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (rank bigint, user_id uuid, username text, avatar_url text, value double precision, is_me boolean, pinned boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  today date := (now() at time zone coalesce(p_timezone, 'UTC'))::date;
  v_from date;
  v_to date;
  me uuid := (select auth.uid());
begin
  if p_metric not in ('longest_fast', 'longest_streak', 'current_streak') then
    raise exception 'unknown metric %', p_metric using errcode = 'invalid_parameter_value';
  end if;

  case p_period
    when 'weekly' then
      v_from := today - (extract(isodow from today)::integer - 1);
      v_to := v_from + 6;
    when 'monthly' then
      v_from := date_trunc('month', today)::date;
      v_to := (date_trunc('month', today) + interval '1 month - 1 day')::date;
    when 'all_time' then
      v_from := null;
      v_to := null;
    else
      raise exception 'unknown period %', p_period using errcode = 'invalid_parameter_value';
  end case;

  return query
  with stats as (
    select s.user_id,
           case p_metric
             when 'longest_fast' then s.longest_fast_hours
             when 'longest_streak' then s.longest_streak::double precision
             else s.current_streak::double precision
           end as value
    from private.user_stats(now(), v_from, v_to) s
  ),
  ranked as (
    select rank() over (order by st.value desc) as rank,
           st.user_id, p.username::text as username, p.avatar_url, st.value,
           coalesce(st.user_id = me, false) as is_me,
           row_number() over (order by st.value desc, p.username) as pos
    from stats st
    join public.profiles p on p.id = st.user_id
    where st.value > 0 or st.user_id = me
  ),
  page as (
    select * from ranked r
    where r.value > 0
    order by r.pos
    offset greatest(p_offset, 0)
    limit least(greatest(p_limit, 1), 100)
  )
  select pg.rank, pg.user_id, pg.username, pg.avatar_url, pg.value, pg.is_me, false
  from page pg
  union all
  select r.rank, r.user_id, r.username, r.avatar_url, r.value, true, true
  from ranked r
  where r.is_me and not exists (select 1 from page pg where pg.is_me)
  order by 7, 1, 3;
end $$;

-- ---------------------------------------------------------------------------
-- Challenges
-- ---------------------------------------------------------------------------

create function private.new_invite_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..8 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1);
    end loop;
    exit when not exists (select 1 from public.challenges c where c.invite_code = code);
  end loop;
  return code;
end $$;

create function public.create_challenge(
  p_name text,
  p_target_hours integer,
  p_protocol_label text,
  p_start_date date,
  p_end_date date
)
returns public.challenges
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := private.require_user();
  c public.challenges;
begin
  insert into public.challenges (creator_id, name, target_hours, protocol_label, start_date, end_date, invite_code)
  values (uid, btrim(p_name), p_target_hours, p_protocol_label, p_start_date, p_end_date, private.new_invite_code())
  returning * into c;

  insert into public.challenge_participants (challenge_id, user_id, status, joined_at)
  values (c.id, uid, 'joined', now());

  return c;
end $$;

-- Invite someone by user id (from search_usernames). Only joined participants of a
-- challenge that is still open can invite. Re-inviting someone who declined is allowed.
create function public.invite_to_challenge(p_challenge uuid, p_user uuid)
returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := private.require_user();
  c public.challenges;
begin
  select * into c from public.challenges where id = p_challenge;
  if not found or not exists (
    select 1 from public.challenge_participants
    where challenge_id = p_challenge and user_id = uid and status = 'joined'
  ) then
    raise exception 'challenge not found' using errcode = 'no_data_found';
  end if;
  if not private.challenge_open(c.end_date) then
    raise exception 'this challenge has finished' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.profiles where id = p_user and username is not null) then
    raise exception 'user not found' using errcode = 'no_data_found';
  end if;

  insert into public.challenge_participants (challenge_id, user_id, status, invited_by, invited_at)
  values (p_challenge, p_user, 'invited', uid, now())
  on conflict (challenge_id, user_id) do update
    set status = 'invited', invited_by = excluded.invited_by, invited_at = excluded.invited_at
    where public.challenge_participants.status = 'declined';
end $$;

create function public.respond_to_invite(p_challenge uuid, p_accept boolean)
returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := private.require_user();
  c public.challenges;
begin
  select * into c from public.challenges where id = p_challenge;
  if not found or not exists (
    select 1 from public.challenge_participants
    where challenge_id = p_challenge and user_id = uid and status = 'invited'
  ) then
    raise exception 'invite not found' using errcode = 'no_data_found';
  end if;
  if p_accept and not private.challenge_open(c.end_date) then
    raise exception 'this challenge has finished' using errcode = 'check_violation';
  end if;

  update public.challenge_participants
  set status = case when p_accept then 'joined' else 'declined' end,
      joined_at = case when p_accept then now() else joined_at end
  where challenge_id = p_challenge and user_id = uid;
end $$;

-- Join with a shared code. Returns the challenge id. Joining twice is a no-op.
create function public.join_challenge_by_code(p_code text)
returns uuid
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := private.require_user();
  c public.challenges;
begin
  select * into c from public.challenges
  where invite_code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'));
  if not found then
    raise exception 'no challenge has that code' using errcode = 'no_data_found';
  end if;
  if not private.challenge_open(c.end_date) then
    raise exception 'this challenge has finished' using errcode = 'check_violation';
  end if;

  insert into public.challenge_participants (challenge_id, user_id, status, joined_at)
  values (c.id, uid, 'joined', now())
  on conflict (challenge_id, user_id) do update
    set status = 'joined', joined_at = coalesce(public.challenge_participants.joined_at, now())
    where public.challenge_participants.status <> 'joined';

  return c.id;
end $$;

-- Challenges the caller is part of or invited to, with their status and headcount.
create function public.get_my_challenges()
returns table (
  id uuid, name text, target_hours integer, protocol_label text,
  start_date date, end_date date, invite_code text, creator_id uuid,
  my_status text, invited_by_username text, participant_count bigint
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.name, c.target_hours, c.protocol_label::text, c.start_date, c.end_date,
         -- Only participants see the code; invitees see it after accepting.
         case when me.status = 'joined' then c.invite_code end,
         c.creator_id, me.status, inviter.username::text,
         (select count(*) from public.challenge_participants cp
           where cp.challenge_id = c.id and cp.status = 'joined')
  from public.challenge_participants me
  join public.challenges c on c.id = me.challenge_id
  left join public.profiles inviter on inviter.id = me.invited_by
  where me.user_id = private.require_user()
    and me.status in ('invited', 'joined')
  order by c.start_date desc, c.created_at desc
$$;

-- Challenge leaderboard: every joined participant against the challenge's goal and
-- dates. Ties: longest streak, then longest fast, then earliest join (brief §8).
create function public.get_challenge_leaderboard(p_challenge uuid, p_metric text)
returns table (
  rank bigint, user_id uuid, username text, avatar_url text, value double precision,
  current_streak integer, longest_streak integer, longest_fast_hours double precision,
  joined_at timestamptz, is_me boolean
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  uid uuid := private.require_user();
  c public.challenges;
begin
  if p_metric not in ('longest_fast', 'longest_streak', 'current_streak') then
    raise exception 'unknown metric %', p_metric using errcode = 'invalid_parameter_value';
  end if;
  select * into c from public.challenges where id = p_challenge;
  if not found or not exists (
    select 1 from public.challenge_participants
    where challenge_id = p_challenge and user_id = uid and status in ('invited', 'joined')
  ) then
    raise exception 'challenge not found' using errcode = 'no_data_found';
  end if;

  return query
  with members as (
    select cp.user_id, cp.joined_at
    from public.challenge_participants cp
    where cp.challenge_id = p_challenge and cp.status = 'joined'
  ),
  stats as (
    select m.user_id, m.joined_at, s.current_streak, s.longest_streak, s.longest_fast_hours
    from members m
    cross join lateral private.user_stats(
      now(), c.start_date, c.end_date, m.user_id, null,
      c.target_hours, c.start_date, c.end_date, c.end_date
    ) s
  )
  select
    row_number() over (
      order by
        case p_metric
          when 'longest_fast' then st.longest_fast_hours
          when 'longest_streak' then st.longest_streak::double precision
          else st.current_streak::double precision
        end desc,
        st.longest_streak desc, st.longest_fast_hours desc, st.joined_at asc
    ),
    st.user_id, p.username::text, p.avatar_url,
    case p_metric
      when 'longest_fast' then st.longest_fast_hours
      when 'longest_streak' then st.longest_streak::double precision
      else st.current_streak::double precision
    end,
    st.current_streak, st.longest_streak, st.longest_fast_hours, st.joined_at,
    st.user_id = uid
  from stats st
  join public.profiles p on p.id = st.user_id
  order by 1;
end $$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

-- Postgres gives EXECUTE on every new function to PUBLIC, and per-schema default
-- privileges cannot take that away. Close everything created above, then open
-- exactly what the app calls.
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
alter default privileges revoke execute on functions from public;
grant execute on function private.is_challenge_member(uuid) to authenticated;

grant execute on function public.get_global_leaderboard(text, text, text, integer, integer) to anon, authenticated;

grant execute on function
  public.get_my_profile(),
  public.search_usernames(text, integer),
  public.import_guest_fasts(jsonb, text),
  public.get_my_daily_hours(date, date),
  public.get_my_stats(date, date, text),
  public.create_challenge(text, integer, text, date, date),
  public.invite_to_challenge(uuid, uuid),
  public.respond_to_invite(uuid, boolean),
  public.join_challenge_by_code(text),
  public.get_my_challenges(),
  public.get_challenge_leaderboard(uuid, text)
to authenticated;
