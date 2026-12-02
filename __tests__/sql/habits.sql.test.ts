/**
 * Habit streaks: access rules, start/reset/stop, and adding guest habits at sign-in.
 */
import { expect } from 'expect';
import { after, before, describe, test } from 'node:test';

import { createTestDb, type TestDb } from './harness';

interface Streak {
  id: string;
  kind: string;
  started_at: Date;
  ended_at: Date | null;
}

let t: TestDb;
let ana: string;
let ben: string;

const streaks = (user: string, kind: string) =>
  t.as<Streak>(user, 'select * from habit_streaks where kind = $1 order by started_at', [kind]);

before(async () => {
  t = await createTestDb();
  ana = await t.createUser('ana');
  ben = await t.createUser('ben');
});
after(async () => {
  await t?.db.close();
});

describe('habits', () => {
  test('starting a habit runs one streak; starting again returns the same one', async () => {
    const [first] = await t.as<Streak>(ana, "select * from start_habit('alcohol')");
    const [again] = await t.as<Streak>(ana, "select * from start_habit('alcohol')");
    expect(again!.id).toBe(first!.id);
    expect(first!.ended_at).toBeNull();
    expect(await streaks(ana, 'alcohol')).toHaveLength(1);
  });

  test('a reset ends the running streak and starts the next', async () => {
    await t.as(ana, "select * from start_habit('soft_drinks')");
    const [next] = await t.as<Streak>(ana, "select * from reset_habit('soft_drinks')");
    const rows = await streaks(ana, 'soft_drinks');
    expect(rows).toHaveLength(2);
    expect(rows[0]!.ended_at).not.toBeNull();
    expect(rows[1]!.id).toBe(next!.id);
    expect(rows[1]!.ended_at).toBeNull();
  });

  test('resetting a habit that isn’t tracked fails', async () => {
    await expect(t.as(ana, "select * from reset_habit('smoking')")).rejects.toThrow(/isn't being tracked/);
  });

  test('stopping keeps past streaks; unknown habits are rejected', async () => {
    await t.as(ana, "select * from start_habit('sweets')");
    await t.as(ana, "select stop_habit('sweets')");
    const rows = await streaks(ana, 'sweets');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.ended_at).not.toBeNull();
    await expect(t.as(ana, "select * from start_habit('coffee')")).rejects.toThrow(/habit_streaks_kind/);
    const [carbs] = await t.as<Streak>(ana, "select * from start_habit('refined_carbs')");
    expect(carbs!.kind).toBe('refined_carbs');
    const [sexual] = await t.as<Streak>(ana, "select * from start_habit('sexual_activity')");
    expect(sexual!.kind).toBe('sexual_activity');
  });

  test('people see only their own habits and can’t write rows directly', async () => {
    expect(await streaks(ben, 'alcohol')).toHaveLength(0);
    await expect(
      t.as(ben, "insert into habit_streaks (kind, started_at) values ('alcohol', now() - interval '30 days')"),
    ).rejects.toThrow(/permission denied/);
    await expect(t.as(ana, "update habit_streaks set started_at = now() - interval '1 year'")).rejects.toThrow(
      /permission denied/,
    );
    await expect(t.as(ana, 'delete from habit_streaks')).rejects.toThrow(/permission denied/);
  });

  test('guests can’t call the habit functions', async () => {
    await expect(t.as(null, "select * from start_habit('alcohol')")).rejects.toThrow(/permission denied/);
    await expect(t.as(null, "select import_guest_habits('[]')")).rejects.toThrow(/permission denied/);
  });
});

describe('adding guest habits at sign-in', () => {
  const day = (n: number) => new Date(Date.UTC(2026, 10, n)).toISOString();

  test('imports streaks once, skips overlaps, and lets the account’s running streak win', async () => {
    const cleo = await t.createUser('cleo');
    // The account has been alcohol-free since Nov 20.
    await t.admin(
      "insert into habit_streaks (user_id, client_id, kind, started_at) values ($1, gen_random_uuid(), 'alcohol', $2)",
      [cleo, day(20)],
    );
    const guest = [
      // Phone: alcohol-free since Nov 10 -> kept as Nov 10–20.
      { client_id: crypto.randomUUID(), kind: 'alcohol', started_at: day(10), ended_at: null },
      // Phone: an older soft-drink streak and a running one.
      { client_id: crypto.randomUUID(), kind: 'soft_drinks', started_at: day(1), ended_at: day(5) },
      { client_id: crypto.randomUUID(), kind: 'soft_drinks', started_at: day(5), ended_at: null },
      // Overlaps the account's alcohol streak -> skipped.
      { client_id: crypto.randomUUID(), kind: 'alcohol', started_at: day(21), ended_at: day(22) },
    ];
    const [{ n }] = (await t.as<{ n: number }>(cleo, 'select import_guest_habits($1) as n', [
      JSON.stringify(guest),
    ])) as [{ n: number }];
    expect(n).toBe(3);

    const alcohol = await streaks(cleo, 'alcohol');
    expect(alcohol.map((r) => [r.started_at.toISOString(), r.ended_at?.toISOString() ?? null])).toEqual([
      [day(10), day(20)],
      [day(20), null],
    ]);
    expect(await streaks(cleo, 'soft_drinks')).toHaveLength(2);

    // Retrying the same upload adds nothing.
    const [again] = await t.as<{ n: number }>(cleo, 'select import_guest_habits($1) as n', [JSON.stringify(guest)]);
    expect(again!.n).toBe(0);
  });

  test('a phone streak that started after the account’s running one is dropped', async () => {
    const dan = await t.createUser('dan');
    await t.admin(
      "insert into habit_streaks (user_id, client_id, kind, started_at) values ($1, gen_random_uuid(), 'sweets', $2)",
      [dan, day(1)],
    );
    const guest = [{ client_id: crypto.randomUUID(), kind: 'sweets', started_at: day(15), ended_at: null }];
    const [res] = await t.as<{ n: number }>(dan, 'select import_guest_habits($1) as n', [JSON.stringify(guest)]);
    expect(res!.n).toBe(0);
    expect(await streaks(dan, 'sweets')).toHaveLength(1);
  });
});
