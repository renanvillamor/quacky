/**
 * Runs the shared metric cases against the Postgres implementation, so SQL
 * (signed-in stats, leaderboards) and TypeScript (guests) always agree.
 */
import { expect } from 'expect';
import { after, before, describe, test } from 'node:test';

import { metricsCases } from '../fixtures/metricsCases';
import { toFasts } from '../fixtures/toFasts';
import { createTestDb, type TestDb } from './harness';

let t: TestDb;
before(async () => {
  t = await createTestDb();
});
after(async () => {
  await t?.db.close();
});

describe('metric rules in SQL (shared cases)', () => {
  metricsCases.forEach((c, i) => test(c.name, async () => {
    const user = await t.createUser(`case_${i}`);
    for (const f of toFasts(c)) {
      await t.admin(
        `insert into public.fasts (user_id, started_at, ended_at, target_hours, start_local_date, start_timezone)
         values ($1, $2, $3, $4, $5, $6)`,
        [user, f.startedAt, f.endedAt, f.targetHours, f.startLocalDate, f.startTimezone],
      );
    }

    const [stats] = await t.admin<{
      current_streak: number;
      longest_streak: number;
      longest_fast_hours: number;
    }>(
      `select * from private.user_stats($1::timestamptz, $2::date, $3::date, $4::uuid, null, $5::integer)`,
      [c.now, c.range.from, c.range.to, user, c.targetHours ?? null],
    );
    expect(stats).toBeDefined();
    expect(stats!.current_streak).toBe(c.expect.currentStreak);
    expect(stats!.longest_streak).toBe(c.expect.longestStreak);
    expect(stats!.longest_fast_hours).toBeCloseTo(c.expect.longestFastHours, 6);

    if (c.expect.statuses) {
      const rows = await t.admin<{ day: Date; status: string }>(
        `select day::text as day, status from private.day_statuses($1::timestamptz, $2::uuid, $3::integer)`,
        [c.now, user, c.targetHours ?? null],
      );
      expect(Object.fromEntries(rows.map((r) => [String(r.day), r.status]))).toEqual(c.expect.statuses);
    }
  }));

  test('the server derives start_local_date from the start time and zone', async () => {
    const user = await t.createUser('derive_date');
    const [row] = await t.admin<{ d: string }>(
      `insert into public.fasts (user_id, started_at, target_hours, start_local_date, start_timezone)
       values ($1, '2026-11-15T16:30:00Z', 16, '1999-01-01', 'Asia/Manila')
       returning start_local_date::text as d`,
      [user],
    );
    expect(row!.d).toBe('2026-11-16');
  });
});
