import {
  computeStats,
  dailyBars,
  daysRemaining,
  dayStatuses,
  eachDay,
  endOfMonth,
  fastsInRange,
  localDateOf,
  periodRange,
} from '@/lib/metrics';
import { metricsCases } from './fixtures/metricsCases';
import { toFasts } from './fixtures/toFasts';

describe('metric rules (shared cases)', () => {
  test.each(metricsCases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const fasts = toFasts(c);
    const now = new Date(c.now);

    const stats = computeStats(fasts, c.range, { today: c.today, now, targetHours: c.targetHours });
    expect(stats.currentStreak).toBe(c.expect.currentStreak);
    expect(stats.longestStreak).toBe(c.expect.longestStreak);
    expect(stats.longestFastHours).toBeCloseTo(c.expect.longestFastHours, 6);

    if (c.expect.statuses) {
      const statuses = Object.fromEntries(dayStatuses(fasts, { now, targetHours: c.targetHours }));
      expect(statuses).toEqual(c.expect.statuses);
    }
  });
});

describe('periods', () => {
  test('weekly is the ISO week, Monday to Sunday', () => {
    expect(periodRange('weekly', '2026-11-29')).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    expect(periodRange('weekly', '2026-11-23')).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    // A week that spans two years.
    expect(periodRange('weekly', '2027-01-01')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });

  test('monthly is the calendar month, including February', () => {
    expect(periodRange('monthly', '2026-11-29')).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(endOfMonth('2027-02-10')).toBe('2027-02-28');
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29');
  });

  test('all-time starts at the earliest fast', () => {
    const fasts = toFasts(metricsCases.find((c) => c.name.startsWith('a gap day'))!);
    expect(periodRange('all_time', '2026-11-29', fasts)).toEqual({ from: '2026-11-16', to: '2026-11-29' });
    expect(periodRange('all_time', '2026-11-29', [])).toEqual({ from: '2026-11-29', to: '2026-11-29' });
  });
});

describe('daily bars', () => {
  test('a multi-day fast is one tall bar on its start day; covered days are neutral', () => {
    const c = metricsCases.find((x) => x.name === 'multi-day: 72h hit covers three days')!;
    const bars = dailyBars(toFasts(c), { from: '2026-11-16', to: '2026-11-22' }, new Date(c.now));
    expect(bars).toHaveLength(7);
    expect(bars[0]).toMatchObject({ date: '2026-11-16', hours: 72, status: 'hit', targetHours: 72 });
    expect(bars.slice(1, 4).map((b) => b.status)).toEqual(['neutral', 'neutral', 'neutral']);
    expect(bars.slice(1).every((b) => b.hours === 0)).toBe(true);
    expect(bars[4]!.status).toBe('empty');
  });

  test('hours of several fasts on one day add up', () => {
    const c = metricsCases.find((x) => x.name.includes('all missed'))!;
    const bars = dailyBars(toFasts(c), { from: '2026-11-18', to: '2026-11-18' }, new Date(c.now));
    expect(bars[0]).toMatchObject({ hours: 12, status: 'miss' });
  });
});

describe('challenges', () => {
  test('only fasts that started within the challenge dates count', () => {
    const c = metricsCases.find((x) => x.name.startsWith('a gap day'))!;
    const inRange = fastsInRange(toFasts(c), { from: '2026-11-17', to: '2026-11-20' });
    expect(inRange.map((f) => f.startLocalDate)).toEqual(['2026-11-17', '2026-11-20']);
  });

  test('days remaining includes today and is 0 when finished', () => {
    expect(daysRemaining('2026-11-30', '2026-11-29')).toBe(2);
    expect(daysRemaining('2026-11-29', '2026-11-29')).toBe(1);
    expect(daysRemaining('2026-11-28', '2026-11-29')).toBe(0);
  });
});

describe('dates', () => {
  test('local date of an instant depends on the zone', () => {
    const instant = '2026-11-15T16:30:00Z';
    expect(localDateOf(instant, 'Asia/Manila')).toBe('2026-11-16');
    expect(localDateOf(instant, 'America/New_York')).toBe('2026-11-15');
  });

  test('eachDay is inclusive and handles month ends', () => {
    expect(eachDay('2026-11-29', '2026-12-02')).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
    expect(eachDay('2026-11-02', '2026-11-01')).toEqual([]);
  });
});
