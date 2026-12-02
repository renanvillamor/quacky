/**
 * Row Level Security and API function checks (brief §10, §13 "RLS stops a user from
 * reading another user's raw fasts").
 */
import { expect } from 'expect';
import { after, before, describe, test } from 'node:test';

import { createTestDb, type TestDb } from './harness';

let t: TestDb;
let ana: string;
let ben: string;
let eve: string;

const TZ = 'Asia/Manila';

async function completedFast(user: string, start: string, hours: number, target = 16) {
  const end = new Date(Date.parse(start) + hours * 3_600_000).toISOString();
  await t.as(
    user,
    `insert into fasts (client_id, started_at, target_hours, start_local_date, start_timezone)
     values (gen_random_uuid(), $1, $2, $3, $4)`,
    // start_local_date is recomputed by the server; any value works here.
    [start, target, start.slice(0, 10), TZ],
  );
  await t.as(user, 'update fasts set ended_at = $1 where ended_at is null', [end]);
}

before(async () => {
  t = await createTestDb();
  ana = await t.createUser('ana');
  ben = await t.createUser('ben_b');
  eve = await t.createUser('eve');
});
after(async () => {
  await t?.db.close();
});

describe('profiles', () => {
  test('a profile row is created for each new auth user', async () => {
    const rows = await t.admin('select id from profiles where id = $1', [ana]);
    expect(rows).toHaveLength(1);
  });

  test('others can read username and avatar but not private settings', async () => {
    const rows = await t.as<{ username: string }>(ben, 'select id, username, avatar_url from profiles where id = $1', [ana]);
    expect(rows[0]!.username).toBe('ana');
    await expect(t.as(ben, 'select fasting_hours from profiles where id = $1', [ana])).rejects.toThrow(/permission denied/);
  });

  test('your own settings come from get_my_profile', async () => {
    const [me] = await t.as<{ username: string; fasting_hours: number }>(ana, 'select * from get_my_profile()');
    expect(me).toMatchObject({ username: 'ana', fasting_hours: 16 });
  });

  test('you can update your own profile but not someone else’s', async () => {
    await t.as(ana, 'update profiles set fasting_hours = 18 where id = $1', [ana]);
    await t.as(ana, 'update profiles set fasting_hours = 99 where id = $1', [ben]);
    const rows = await t.admin<{ id: string; fasting_hours: number }>(
      'select id, fasting_hours from profiles where id = any($1)',
      [[ana, ben]],
    );
    expect(Object.fromEntries(rows.map((r) => [r.id, r.fasting_hours]))).toEqual({ [ana]: 18, [ben]: 16 });
  });

  test('sign-up takes the username from the account address, lowercased', async () => {
    const id = crypto.randomUUID();
    await t.admin("insert into auth.users (id, email) values ($1, 'New_Duck@accounts.test')", [id]);
    const [p] = await t.admin<{ username: string }>('select username::text from profiles where id = $1', [id]);
    expect(p!.username).toBe('new_duck');
  });

  test('sign-up rejects invalid usernames and ones taken in another case', async () => {
    for (const email of ['ab@accounts.test', 'has-dash@accounts.test', 'a_name_that_is_far_too_long@accounts.test', '']) {
      await expect(
        t.admin('insert into auth.users (id, email) values ($1, $2)', [crypto.randomUUID(), email || null]),
      ).rejects.toThrow(/invalid username/);
    }
    await expect(t.createUser('ANA')).rejects.toThrow(/profiles_username_key|duplicate/);
  });

  test('usernames are permanent', async () => {
    await expect(t.as(ana, "update profiles set username = 'renamed' where id = $1", [ana])).rejects.toThrow(
      /permission denied/,
    );
    await expect(t.admin("update profiles set username = 'renamed' where id = $1", [ana])).rejects.toThrow(
      /cannot be changed/,
    );
  });

  test('username search is a prefix match that treats _ literally', async () => {
    const rows = await t.as<{ username: string }>(ana, "select username from search_usernames('ben_')");
    expect(rows.map((r) => r.username)).toEqual(['ben_b']);
    const none = await t.as(ana, "select username from search_usernames('be%')");
    expect(none).toHaveLength(0);
    const self = await t.as(ana, "select username from search_usernames('an')");
    expect(self).toHaveLength(0);
  });
});

describe('fasts', () => {
  test('a user cannot read another user’s raw fasts', async () => {
    await completedFast(ana, '2026-11-16T12:00:00Z', 16);
    expect(await t.as(ana, 'select * from fasts')).toHaveLength(1);
    expect(await t.as(ben, 'select * from fasts')).toHaveLength(0);
    expect(await t.as(null, 'select 1 from fasts').catch((e: Error) => e.message)).toMatch(/permission denied/);
  });

  test('a user cannot insert a fast for someone else', async () => {
    await expect(
      t.as(
        ben,
        `insert into fasts (started_at, target_hours, start_local_date, start_timezone)
         values (now() - interval '1 hour', 16, current_date, 'UTC') returning id`,
      ).then(() => t.as(ben, `update fasts set ended_at = now() where ended_at is null`)),
    ).resolves.toBeDefined();
    await expect(
      t.as(ben, `insert into fasts (user_id, started_at, target_hours, start_local_date, start_timezone)
                 values ($1, now(), 16, current_date, 'UTC')`, [ana]),
    ).rejects.toThrow(/permission denied/);
  });

  test('only one active fast per user', async () => {
    const insert = () =>
      t.as(eve, `insert into fasts (started_at, target_hours, start_local_date, start_timezone)
                 values (now() - interval '1 hour', 16, current_date, 'UTC')`);
    await insert();
    await expect(insert()).rejects.toThrow(/fasts_one_active_per_user/);
    await t.as(eve, 'delete from fasts where ended_at is null');
  });

  test('completed fasts cannot be edited or deleted', async () => {
    await t.as(ana, `update fasts set ended_at = now() - interval '1 minute' where ended_at is not null`);
    await t.as(ana, 'delete from fasts');
    const [row] = await t.as<{ n: number; ended: string }>(ana, 'select count(*)::int as n, max(ended_at)::text as ended from fasts');
    expect(row!.n).toBe(1);
    expect(row!.ended).toContain('2026-11-17');
  });

  test('fasts cannot start or end in the future, and need a real time zone', async () => {
    await expect(
      t.as(eve, `insert into fasts (started_at, target_hours, start_local_date, start_timezone)
                 values (now() + interval '1 day', 16, current_date, 'UTC')`),
    ).rejects.toThrow(/future/);
    await expect(
      t.as(eve, `insert into fasts (started_at, target_hours, start_local_date, start_timezone)
                 values (now(), 16, current_date, 'Mars/Olympus')`),
    ).rejects.toThrow(/time zone/);
  });
});

describe('importing guest fasts', () => {
  const guest = (start: string, hours: number | null) => ({
    client_id: crypto.randomUUID(),
    started_at: start,
    ended_at: hours === null ? null : new Date(Date.parse(start) + hours * 3_600_000).toISOString(),
    target_hours: 16,
    start_timezone: TZ,
  });

  test('uploads fasts, skips overlaps, and is safe to retry', async () => {
    const user = await t.createUser('importer');
    await completedFast(user, '2026-11-20T12:00:00Z', 16);
    const fasts = [
      guest('2026-11-18T12:00:00Z', 16),
      guest('2026-11-20T20:00:00Z', 4), // overlaps the account's fast
      guest('2026-11-22T12:00:00Z', 16),
    ];
    const [first] = await t.as(user, 'select * from import_guest_fasts($1::jsonb)', [JSON.stringify(fasts)]);
    expect(first).toEqual({ imported: 2, skipped: 1, already_uploaded: 0 });
    const [again] = await t.as(user, 'select * from import_guest_fasts($1::jsonb)', [JSON.stringify(fasts)]);
    expect(again).toEqual({ imported: 0, skipped: 1, already_uploaded: 2 });
    expect(await t.as(user, 'select * from fasts')).toHaveLength(3);
  });

  test('asks which active fast to keep when both exist', async () => {
    const user = await t.createUser('two_active');
    await t.as(user, `insert into fasts (started_at, target_hours, start_local_date, start_timezone)
                      values (now() - interval '3 hours', 16, current_date, 'UTC')`);
    const device = [guest(new Date(Date.now() - 3_600_000).toISOString(), null)];
    await expect(
      t.as(user, 'select * from import_guest_fasts($1::jsonb)', [JSON.stringify(device)]),
    ).rejects.toThrow(/both the device and the account have an active fast/);

    const [kept] = await t.as(user, "select * from import_guest_fasts($1::jsonb, 'device')", [JSON.stringify(device)]);
    expect(kept).toMatchObject({ imported: 1 });
    const active = await t.as<{ client_id: string }>(user, 'select client_id from fasts where ended_at is null');
    expect(active).toEqual([{ client_id: device[0]!.client_id }]);
  });
});

describe('challenges', () => {
  let challengeId: string;
  let code: string;

  test('creating a challenge makes the creator a participant and issues a readable code', async () => {
    const [c] = await t.as<{ id: string; invite_code: string }>(
      ana,
      "select * from create_challenge('Open challenge', 16, '16:8', current_date - 20, current_date + 20)",
    );
    challengeId = c!.id;
    code = c!.invite_code;
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    const mine = await t.as<{ my_status: string }>(ana, 'select * from get_my_challenges()');
    expect(mine.map((m) => m.my_status)).toEqual(['joined']);
  });

  test('outsiders cannot see the challenge or its participants', async () => {
    expect(await t.as(eve, 'select * from challenges')).toHaveLength(0);
    expect(await t.as(eve, 'select * from challenge_participants')).toHaveLength(0);
    await expect(
      t.as(eve, "select * from get_challenge_leaderboard($1, 'longest_fast')", [challengeId]),
    ).rejects.toThrow(/not found/);
  });

  test('participants invite by user id; invitees can accept or decline', async () => {
    await t.as(ana, 'select invite_to_challenge($1, $2)', [challengeId, ben]);
    const [inv] = await t.as<{ my_status: string; invite_code: string | null; invited_by_username: string }>(
      ben,
      'select * from get_my_challenges()',
    );
    expect(inv).toMatchObject({ my_status: 'invited', invite_code: null, invited_by_username: 'ana' });
    await t.as(ben, 'select respond_to_invite($1, false)', [challengeId]);
    expect(await t.as(ben, 'select * from challenges')).toHaveLength(0);
    // Re-inviting after a decline is allowed.
    await t.as(ana, 'select invite_to_challenge($1, $2)', [challengeId, ben]);
    await t.as(ben, 'select respond_to_invite($1, true)', [challengeId]);
    expect(await t.as(ben, 'select * from challenges')).toHaveLength(1);
  });

  test('non-participants cannot invite', async () => {
    await expect(t.as(eve, 'select invite_to_challenge($1, $2)', [challengeId, eve])).rejects.toThrow(/not found/);
  });

  test('anyone signed in can join with the code, typed loosely', async () => {
    const loose = `${code.slice(0, 4).toLowerCase()}-${code.slice(4)}`;
    const [row] = await t.as<{ id: string }>(eve, 'select join_challenge_by_code($1) as id', [loose]);
    expect(row!.id).toBe(challengeId);
    await expect(t.as(eve, "select join_challenge_by_code('ZZZZZZZZ')")).rejects.toThrow(/no challenge/);
  });

  test('a finished challenge cannot be joined', async () => {
    const [old] = await t.as<{ invite_code: string }>(
      ana,
      "select * from create_challenge('Last year', 16, '16:8', '2025-01-01', '2025-01-31')",
    );
    await expect(t.as(ben, 'select join_challenge_by_code($1)', [old!.invite_code])).rejects.toThrow(/finished/);
  });

  test('the leaderboard uses the challenge goal and dates', async () => {
    // ben: 14h fasts (miss his own 16h goal) — with a 12h challenge goal they hit.
    const [c] = await t.as<{ id: string }>(
      ben,
      "select * from create_challenge('Twelve', 12, 'custom', '2026-11-10', '2026-11-12')",
    );
    await completedFast(ben, '2026-11-10T12:00:00Z', 14);
    await completedFast(ben, '2026-11-11T12:00:00Z', 14);
    await completedFast(ben, '2026-11-14T12:00:00Z', 30); // after the end date: ignored
    const rows = await t.as<{ username: string; longest_streak: number; longest_fast_hours: number }>(
      ben,
      "select * from get_challenge_leaderboard($1, 'longest_streak')",
      [c!.id],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ username: 'ben_b', longest_streak: 2, longest_fast_hours: 14 });
  });
});

describe('global leaderboard', () => {
  test('guests can view it but get no own row; guests can call nothing else', async () => {
    const rows = await t.as<{ username: string; is_me: boolean }>(
      null,
      "select * from get_global_leaderboard('all_time', 'longest_fast', 'Asia/Manila')",
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.is_me === false)).toBe(true);
    expect(Object.keys(rows[0]!).sort()).toEqual(['avatar_url', 'is_me', 'pinned', 'rank', 'user_id', 'username', 'value']);
    await expect(t.as(null, 'select * from search_usernames($1)', ['a'])).rejects.toThrow(/permission denied/);
    await expect(t.as(null, 'select * from get_my_profile()')).rejects.toThrow(/permission denied/);
    await expect(t.as(null, 'select * from profiles')).rejects.toThrow(/permission denied/);
  });

  test('your own row is included even when you are not on the page', async () => {
    const quiet = await t.createUser('quiet');
    const rows = await t.as<{ username: string; is_me: boolean; value: number }>(
      quiet,
      "select * from get_global_leaderboard('all_time', 'longest_fast', 'UTC', 1, 0)",
    );
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ username: 'quiet', is_me: true, pinned: true, value: 0 });
  });

  test('ranks by the chosen metric', async () => {
    const rows = await t.as<{ username: string; value: number; rank: number }>(
      ana,
      "select * from get_global_leaderboard('all_time', 'longest_fast', 'UTC')",
    );
    const top = rows[0]!;
    expect(top.username).toBe('ben_b');
    expect(top.value).toBeCloseTo(30);
    expect(Number(top.rank)).toBe(1);
  });
});

describe('storage', () => {
  test('avatars: owners write only inside their own folder', async () => {
    await t.as(ana, "insert into storage.objects (bucket_id, name) values ('avatars', $1)", [`${ana}/a.jpg`]);
    await expect(
      t.as(ana, "insert into storage.objects (bucket_id, name) values ('avatars', $1)", [`${ben}/a.jpg`]),
    ).rejects.toThrow(/row-level security/);
    expect(await t.as(null, "select name from storage.objects where bucket_id = 'avatars'")).toHaveLength(1);
  });
});
