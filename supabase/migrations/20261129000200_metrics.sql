-- Fasting metrics (brief §5). Mirrors lib/metrics/index.ts; the shared cases in
-- __tests__/fixtures/metricsCases.ts are run against both implementations.
--
-- Day status: hit | miss | pending | neutral. Days with no row are "empty".
--   hit      a completed fast that started that day reached the goal
--   pending  no completed fast hit, but a fast that started that day is still running
--   miss     fasts started that day, all completed, none hit
--   neutral  nothing started that day, but an earlier fast was running during it
-- Streaks: hit adds, neutral/pending are skipped, miss/empty break.

-- Status of every day touched by each user's fasts.
--   p_user        one user, or null for every user with a username
--   p_target      goal override (challenges); null uses each fast's own goal
--   p_scope_from/to  only fasts that started in this range count (challenges)
create function private.day_statuses(
  p_now timestamptz,
  p_user uuid default null,
  p_target integer default null,
  p_scope_from date default null,
  p_scope_to date default null
)
returns table (user_id uuid, day date, status text)
language sql stable set search_path = '' as $$
  with f as (
    select fa.*
    from public.fasts fa
    join public.profiles p on p.id = fa.user_id
    where (p_user is null and p.username is not null or fa.user_id = p_user)
      and (p_scope_from is null or fa.start_local_date >= p_scope_from)
      and (p_scope_to is null or fa.start_local_date <= p_scope_to)
      and fa.started_at <= p_now
  ),
  started as (
    select
      f.user_id,
      f.start_local_date as day,
      case
        when bool_or(
          f.ended_at is not null
          and f.ended_at - f.started_at >= make_interval(hours => coalesce(p_target, f.target_hours))
        ) then 'hit'
        when bool_or(f.ended_at is null) then 'pending'
        else 'miss'
      end as status
    from f
    group by f.user_id, f.start_local_date
  ),
  covered as (
    -- The end instant is exclusive, matching coveredDates() in TypeScript.
    select distinct f.user_id, d::date as day
    from f
    cross join lateral generate_series(
      f.start_local_date + 1,
      ((coalesce(f.ended_at, p_now) - interval '1 millisecond') at time zone f.start_timezone)::date,
      interval '1 day'
    ) d
  )
  select s.user_id, s.day, s.status from started s
  union all
  select c.user_id, c.day, 'neutral'
  from covered c
  where not exists (select 1 from started s where s.user_id = c.user_id and s.day = c.day)
$$;

-- Current streak, longest streak within [p_from, p_to], and longest completed fast
-- within [p_from, p_to], per user.
--   p_tz  zone that defines "today"; null uses the zone of the user's latest fast,
--         falling back to UTC.
--   p_streak_until  cap for "today" (a finished challenge measures as of its end date)
create function private.user_stats(
  p_now timestamptz,
  p_from date,
  p_to date,
  p_user uuid default null,
  p_tz text default null,
  p_target integer default null,
  p_scope_from date default null,
  p_scope_to date default null,
  p_streak_until date default null
)
returns table (user_id uuid, current_streak integer, longest_streak integer, longest_fast_hours double precision)
language sql stable set search_path = '' as $$
  with users as (
    select p.id as user_id
    from public.profiles p
    where (p_user is null and p.username is not null) or p.id = p_user
  ),
  today as (
    select
      u.user_id,
      least(
        (p_now at time zone coalesce(
          p_tz,
          (select fa.start_timezone from public.fasts fa
            where fa.user_id = u.user_id order by fa.started_at desc limit 1),
          'UTC'
        ))::date,
        coalesce(p_streak_until, 'infinity'::date)
      ) as today
    from users u
  ),
  st as (
    select * from private.day_statuses(p_now, p_user, p_target, p_scope_from, p_scope_to)
  ),

  -- Longest streak: islands of consecutive non-breaking days inside the range.
  in_range as (
    select st.user_id, st.day, st.status,
           st.day - (row_number() over (partition by st.user_id order by st.day))::integer as grp
    from st
    where st.status <> 'miss'
      and (p_from is null or st.day >= p_from)
      and (p_to is null or st.day <= p_to)
  ),
  longest as (
    select r.user_id, max(r.hits)::integer as longest_streak
    from (
      select user_id, grp, count(*) filter (where status = 'hit') as hits
      from in_range group by user_id, grp
    ) r
    group by r.user_id
  ),

  -- Current streak: the island that reaches today. Today counts as present (it can't
  -- break the streak) unless it already has a missed fast.
  upto_today as (
    select st.user_id, st.day, st.status
    from st join today t on t.user_id = st.user_id
    where st.day <= t.today
    union all
    select t.user_id, t.today, 'neutral'
    from today t
    where not exists (select 1 from st where st.user_id = t.user_id and st.day = t.today)
  ),
  islands as (
    select u.user_id, u.day, u.status,
           u.day - (row_number() over (partition by u.user_id order by u.day))::integer as grp
    from upto_today u
    where u.status <> 'miss'
  ),
  current as (
    select t.user_id,
      case
        when exists (select 1 from st where st.user_id = t.user_id and st.day = t.today and st.status = 'miss') then 0
        else coalesce((
          select count(*) filter (where i.status = 'hit')
          from islands i
          where i.user_id = t.user_id
            and i.grp = (select i2.grp from islands i2 where i2.user_id = t.user_id and i2.day = t.today)
        ), 0)
      end::integer as current_streak
    from today t
  ),

  longest_fast as (
    select fa.user_id,
           max(extract(epoch from fa.ended_at - fa.started_at) / 3600.0)::double precision as hours
    from public.fasts fa
    join users u on u.user_id = fa.user_id
    where fa.ended_at is not null
      and (p_from is null or fa.start_local_date >= p_from)
      and (p_to is null or fa.start_local_date <= p_to)
      and (p_scope_from is null or fa.start_local_date >= p_scope_from)
      and (p_scope_to is null or fa.start_local_date <= p_scope_to)
    group by fa.user_id
  )

  select
    u.user_id,
    coalesce(c.current_streak, 0),
    coalesce(l.longest_streak, 0),
    coalesce(lf.hours, 0)
  from users u
  left join current c on c.user_id = u.user_id
  left join longest l on l.user_id = u.user_id
  left join longest_fast lf on lf.user_id = u.user_id
$$;
