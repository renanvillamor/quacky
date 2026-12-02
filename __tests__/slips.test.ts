import { bucketsOf, slipRange, slipReport, slipsOf } from '@/features/habits/slips';
import type { HabitStreak } from '@/features/habits/streaks';

const TZ = 'UTC';
const at = (date: string, hour = 12) => `${date}T${String(hour).padStart(2, '0')}:00:00.000Z`;

// Alcohol: tracked from Nov 1, slipped Dec 1 and Dec 3. Sweets: slipped Nov 30, then
// stopped on Dec 2 (a stop is not a slip). Smoking: tracked and stopped in October.
const streaks: HabitStreak[] = [
  { id: 'a1', kind: 'alcohol', startedAt: at('2026-11-01'), endedAt: at('2026-12-01') },
  { id: 'a2', kind: 'alcohol', startedAt: at('2026-12-01'), endedAt: at('2026-12-03') },
  { id: 'a3', kind: 'alcohol', startedAt: at('2026-12-03'), endedAt: null },
  { id: 's1', kind: 'sweets', startedAt: at('2026-11-10'), endedAt: at('2026-11-30') },
  { id: 's2', kind: 'sweets', startedAt: at('2026-11-30'), endedAt: at('2026-12-02') },
  { id: 'k1', kind: 'smoking', startedAt: at('2026-10-01'), endedAt: at('2026-10-05') },
];

describe('habit slips', () => {
  test('a reset is a slip; stopping is not', () => {
    expect(slipsOf(streaks, TZ)).toEqual([
      { kind: 'alcohol', date: '2026-12-01' },
      { kind: 'alcohol', date: '2026-12-03' },
      { kind: 'sweets', date: '2026-11-30' },
    ]);
  });

  test('slips land on the local day', () => {
    const late = [
      { id: 'x1', kind: 'alcohol' as const, startedAt: at('2026-12-01', 1), endedAt: at('2026-12-01', 23) },
      { id: 'x2', kind: 'alcohol' as const, startedAt: at('2026-12-01', 23), endedAt: null },
    ];
    expect(slipsOf(late, 'Asia/Manila')[0]!.date).toBe('2026-12-02');
  });

  test('periods: Monday weeks, calendar months and years', () => {
    expect(slipRange('week', '2026-12-02', 0)).toEqual({ from: '2026-11-30', to: '2026-12-06' });
    expect(slipRange('month', '2026-12-02', -1)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(slipRange('year', '2026-12-02', -1)).toEqual({ from: '2025-01-01', to: '2025-12-31' });
    const months = bucketsOf('year', slipRange('year', '2024-05-01', 0));
    expect(months).toHaveLength(12);
    expect(months[1]).toEqual({ from: '2024-02-01', to: '2024-02-29' });
  });

  test('a week report counts per day and per habit', () => {
    const week = slipRange('week', '2026-12-04', 0);
    const r = slipReport(streaks, 'week', week, '2026-12-04', TZ);
    expect(r.rows.map((x) => x.kind)).toEqual(['sweets', 'alcohol']); // catalog order; smoking was October
    expect(r.rows.find((x) => x.kind === 'alcohol')!.counts).toEqual([0, 1, 0, 1, 0, 0, 0]);
    expect(r.rows.find((x) => x.kind === 'sweets')!.counts).toEqual([1, 0, 0, 0, 0, 0, 0]);
    expect(r.total).toBe(3);
    // Mon–Fri so far, slips on Mon, Tue and Thu.
    expect(r.slipFreeDays).toBe(2);
    expect(r.most).toBe('alcohol');
  });

  test('a year report groups by month', () => {
    const year = slipRange('year', '2026-12-04', 0);
    const r = slipReport(streaks, 'year', year, '2026-12-04', TZ);
    expect(r.rows.map((x) => x.kind)).toEqual(['sweets', 'alcohol', 'smoking']);
    expect(r.rows.find((x) => x.kind === 'alcohol')!.counts.slice(10)).toEqual([0, 2]);
    expect(r.rows.find((x) => x.kind === 'smoking')!.total).toBe(0);
  });
});
