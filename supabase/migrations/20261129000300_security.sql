-- Row Level Security and privileges (brief §10).
-- Supabase grants every new table and function to anon/authenticated by default, so
-- everything is revoked first and then opened deliberately.

alter table public.profiles enable row level security;
alter table public.fasts enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_participants enable row level security;

revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public, anon, authenticated;

-- Policies call private.is_challenge_member(), so signed-in users need to reach it.
-- The private schema is not exposed by the API, so this does not publish it.
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------------
-- profiles: other signed-in users may read only id, username and avatar.
-- Your own settings come from get_my_profile().
-- ---------------------------------------------------------------------------

grant select (id, username, avatar_url) on public.profiles to authenticated;
grant update (avatar_url, fasting_hours, protocol_label, theme_preference)
  on public.profiles to authenticated;

create policy profiles_read on public.profiles
  for select to authenticated using (true);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- fasts: only your own. v1 has no editing: you can start a fast, end it once,
-- and delete a fast only while it is still running (dropping the extra active
-- fast when merging guest data).
-- ---------------------------------------------------------------------------

grant select on public.fasts to authenticated;
grant insert (client_id, started_at, target_hours, start_local_date, start_timezone)
  on public.fasts to authenticated;
grant update (ended_at) on public.fasts to authenticated;
grant delete on public.fasts to authenticated;

create policy fasts_select_own on public.fasts
  for select to authenticated using (user_id = (select auth.uid()));

create policy fasts_insert_own on public.fasts
  for insert to authenticated with check (user_id = (select auth.uid()));

create policy fasts_end_own_active on public.fasts
  for update to authenticated
  using (user_id = (select auth.uid()) and ended_at is null)
  with check (user_id = (select auth.uid()));

create policy fasts_delete_own_active on public.fasts
  for delete to authenticated
  using (user_id = (select auth.uid()) and ended_at is null);

-- ---------------------------------------------------------------------------
-- challenges and participants: visible to participants and invitees.
-- All writes go through the functions in the next migration.
-- ---------------------------------------------------------------------------

-- Security definer so the policies below don't recurse into each other.
create function private.is_challenge_member(p_challenge uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.challenge_participants cp
    where cp.challenge_id = p_challenge
      and cp.user_id = (select auth.uid())
      and cp.status in ('invited', 'joined')
  )
$$;
grant execute on function private.is_challenge_member(uuid) to authenticated;

grant select on public.challenges to authenticated;
grant select on public.challenge_participants to authenticated;

create policy challenges_members_read on public.challenges
  for select to authenticated using (private.is_challenge_member(id));

create policy participants_members_read on public.challenge_participants
  for select to authenticated using (private.is_challenge_member(challenge_id));
