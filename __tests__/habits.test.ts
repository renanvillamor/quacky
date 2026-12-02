import {
  applyReset,
  bestStreakMs,
  formatCounter,
  runningStreak,
  slipCount,
  defaultsToStart,
  trackedKinds,
  type HabitStreak,
} from '@/features/habits/streaks';

const H = 3_600_000;
const at = (h: number) => new Date(Date.UTC(2026, 10, 1) + h * H).toISOString();

describe('habit streaks', () => {
  const streaks: HabitStreak[] = [
    { id: 'a1', kind: 'alcohol', startedAt: at(0), endedAt: at(100) }, // slip at 100h
    { id: 'a2', kind: 'alcohol', startedAt: at(100), endedAt: null },
    { id: 's1', kind: 'sweets', startedAt: at(0), endedAt: at(10) }, // stopped tracking
  ];

  test('the running streak and best include the one in progress', () => {
    expect(runningStreak(streaks, 'alcohol')?.id).toBe('a2');
    expect(runningStreak(streaks, 'sweets')).toBeNull();
    expect(bestStreakMs(streaks, 'alcohol', new Date(at(150)))).toBe(100 * H);
    expect(bestStreakMs(streaks, 'alcohol', new Date(at(250)))).toBe(150 * H);
  });

  test('only slips count as resets, not stopping', () => {
    expect(slipCount(streaks, 'alcohol')).toBe(1);
    expect(slipCount(streaks, 'sweets')).toBe(0);
  });

  test('tracked habits come in catalog order', () => {
    const more: HabitStreak[] = [...streaks, { id: 'x', kind: 'sugary_drinks', startedAt: at(5), endedAt: null }];
    expect(trackedKinds(more)).toEqual(['alcohol', 'sugary_drinks']);
  });

  test('a reset ends the running streak and starts the next at the same moment', () => {
    const next = applyReset(streaks, 'alcohol', new Date(at(120)), 'a3');
    expect(next.find((s) => s.id === 'a2')?.endedAt).toBe(at(120));
    expect(runningStreak(next, 'alcohol')).toEqual({ id: 'a3', kind: 'alcohol', startedAt: at(120), endedAt: null });
    // A clock that moved backwards never makes a negative streak.
    const back = applyReset(streaks, 'alcohol', new Date(at(50)), 'a3');
    expect(back.find((s) => s.id === 'a2')?.endedAt).toBe(at(100));
    // Nothing happens for a habit that isn't tracked.
    expect(applyReset(streaks, 'sweets', new Date(at(120)), 'z')).toBe(streaks);
  });

  test('counter format', () => {
    expect(formatCounter(0)).toBe('00:00:00');
    expect(formatCounter(4 * H + 12 * 60_000 + 9_000)).toBe('04:12:09');
    expect(formatCounter(3 * 24 * H + 4 * H + 5_000)).toBe('3d 04:00:05');
    expect(formatCounter(-5)).toBe('00:00:00');
  });
});

describe('default habits', () => {
  test('started once: never again after being stopped', () => {
    expect(defaultsToStart([])).toEqual(['sweets', 'soft_drinks', 'alcohol', 'refined_carbs']);
    const stopped: HabitStreak[] = [
      { id: 'x', kind: 'soft_drinks', startedAt: at(0), endedAt: at(5) },
      { id: 'y', kind: 'alcohol', startedAt: at(0), endedAt: null },
    ];
    expect(defaultsToStart(stopped)).toEqual(['sweets', 'refined_carbs']);
  });
});
