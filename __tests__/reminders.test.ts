import { DEFAULT_REMINDERS, planReminders, type ReminderKind } from '@/features/fasting/reminders';
import type { Fast } from '@/lib/metrics';

const H = 3_600_000;
const START = Date.UTC(2026, 11, 1, 20, 0);
const fast = (targetHours: number): Fast => ({
  id: 'f1',
  startedAt: new Date(START).toISOString(),
  endedAt: null,
  targetHours,
  startLocalDate: '2026-12-01',
  startTimezone: 'UTC',
});
const all: Record<ReminderKind, boolean> = { halfway: true, twoHoursLeft: true, oneHourLeft: true, goal: true };
const time = () => '12:00 PM';
const kinds = (f: Fast, on = all, now = START) => planReminders(f, on, now, time).map((r) => [r.kind, (r.at - START) / H]);

describe('fasting reminders', () => {
  test('a 16-hour fast gets every reminder at the right time', () => {
    expect(kinds(fast(16))).toEqual([
      ['halfway', 8],
      ['twoHoursLeft', 14],
      ['oneHourLeft', 15],
      ['goal', 16],
    ]);
  });

  test('by default only the goal is reminded', () => {
    expect(kinds(fast(16), DEFAULT_REMINDERS)).toEqual([['goal', 16]]);
  });

  test('reminders already past are skipped (e.g. after a reinstall mid-fast)', () => {
    expect(kinds(fast(16), all, START + 14.5 * H)).toEqual([
      ['oneHourLeft', 15],
      ['goal', 16],
    ]);
  });

  test('short fasts: none at the start, and one notification per moment', () => {
    // 2h: "2 hours to go" would be at the start; halfway and "1 hour to go" coincide.
    expect(kinds(fast(2))).toEqual([
      ['oneHourLeft', 1],
      ['goal', 2],
    ]);
    // 4h: halfway is also "2 hours to go".
    expect(kinds(fast(4))).toEqual([
      ['twoHoursLeft', 2],
      ['oneHourLeft', 3],
      ['goal', 4],
    ]);
  });

  test('the text names the goal and when it ends', () => {
    const [half] = planReminders(fast(16), { ...DEFAULT_REMINDERS, halfway: true }, START, time);
    expect(half?.body).toBe('Half of your 16-hour fast is done. Your goal is at 12:00 PM.');
  });
});
