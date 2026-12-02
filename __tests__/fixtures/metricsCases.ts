/**
 * Shared metric cases (brief §5). Run against the TypeScript implementation in
 * metrics.test.ts and against the Postgres functions in metrics.sql.test.ts, so both
 * must produce identical results.
 *
 * Calendar reference: 2026-11-16 and 2026-11-23 are Mondays. Asia/Manila is UTC+8
 * with no daylight saving; America/New_York leaves DST on 2026-11-01.
 */
import type { DayStatus } from '@/lib/metrics';

export interface CaseFast {
  /** Start with an explicit UTC offset. */
  start: string;
  /** Duration in hours, or null for a fast that is still running. */
  hours: number | null;
  target: number;
  /** IANA zone the fast started in. Defaults to the case's zone. */
  tz?: string;
}

export interface MetricsCase {
  name: string;
  tz?: string;
  fasts: CaseFast[];
  now: string;
  today: string;
  range: { from: string; to: string };
  /** Challenge goal, overriding each fast's own target. */
  targetHours?: number;
  expect: {
    statuses?: Record<string, DayStatus>;
    currentStreak: number;
    longestStreak: number;
    longestFastHours: number;
  };
}

const WEEK = { from: '2026-11-16', to: '2026-11-22' };
const NOV = { from: '2026-11-01', to: '2026-11-30' };

export const metricsCases: MetricsCase[] = [
  {
    name: 'a fast from 8 PM Monday to 12 PM Tuesday counts toward Monday',
    fasts: [{ start: '2026-11-16T20:00:00+08:00', hours: 16, target: 16 }],
    now: '2026-11-17T18:00:00+08:00',
    today: '2026-11-17',
    range: WEEK,
    expect: {
      statuses: { '2026-11-16': 'hit', '2026-11-17': 'neutral' },
      currentStreak: 1,
      longestStreak: 1,
      longestFastHours: 16,
    },
  },
  {
    name: 'multiple fasts on one day: any hit makes the day a hit',
    fasts: [
      { start: '2026-11-18T06:00:00+08:00', hours: 10, target: 16 },
      { start: '2026-11-18T18:00:00+08:00', hours: 16, target: 16 },
    ],
    now: '2026-11-19T12:00:00+08:00',
    today: '2026-11-19',
    range: WEEK,
    expect: {
      statuses: { '2026-11-18': 'hit', '2026-11-19': 'neutral' },
      currentStreak: 1,
      longestStreak: 1,
      longestFastHours: 16,
    },
  },
  {
    name: 'multiple fasts on one day: all missed makes the day a miss',
    fasts: [
      { start: '2026-11-18T06:00:00+08:00', hours: 4, target: 16 },
      { start: '2026-11-18T12:00:00+08:00', hours: 8, target: 16 },
    ],
    now: '2026-11-18T22:00:00+08:00',
    today: '2026-11-18',
    range: WEEK,
    expect: { statuses: { '2026-11-18': 'miss' }, currentStreak: 0, longestStreak: 0, longestFastHours: 8 },
  },
  {
    name: 'a gap day breaks the streak',
    fasts: [
      { start: '2026-11-16T20:00:00+08:00', hours: 16, target: 16 },
      { start: '2026-11-17T20:00:00+08:00', hours: 16, target: 16 },
      // 2026-11-18: nothing started; the 17th's fast ends at 12:00 on the 18th → neutral.
      // 2026-11-19: empty
      { start: '2026-11-20T08:00:00+08:00', hours: 17, target: 16 },
      { start: '2026-11-21T08:00:00+08:00', hours: 16, target: 16 },
    ],
    now: '2026-11-21T23:00:00+08:00',
    today: '2026-11-21',
    range: WEEK,
    expect: {
      statuses: {
        '2026-11-16': 'hit',
        '2026-11-17': 'hit',
        '2026-11-18': 'neutral',
        '2026-11-20': 'hit',
        '2026-11-21': 'hit',
      },
      currentStreak: 2,
      longestStreak: 2,
      longestFastHours: 17,
    },
  },
  {
    name: 'changing the protocol does not change past results',
    fasts: [
      // Goal was 18h then; 16h missed it.
      { start: '2026-11-16T20:00:00+08:00', hours: 16, target: 18 },
      // Protocol changed to 14:10; the same 16h now hits.
      { start: '2026-11-17T20:00:00+08:00', hours: 16, target: 14 },
    ],
    now: '2026-11-18T13:00:00+08:00',
    today: '2026-11-18',
    range: WEEK,
    expect: {
      statuses: { '2026-11-16': 'miss', '2026-11-17': 'hit', '2026-11-18': 'neutral' },
      currentStreak: 1,
      longestStreak: 1,
      longestFastHours: 16,
    },
  },
  {
    name: 'today does not break the streak before a fast is completed',
    fasts: [
      { start: '2026-11-16T20:00:00+08:00', hours: 16, target: 16 },
      { start: '2026-11-17T20:00:00+08:00', hours: 16, target: 16 },
    ],
    now: '2026-11-19T09:00:00+08:00',
    today: '2026-11-19',
    range: WEEK,
    // The 18th is covered until noon, the 19th is today and empty.
    expect: { currentStreak: 2, longestStreak: 2, longestFastHours: 16 },
  },
  {
    name: 'a missed fast completed today breaks the current streak',
    fasts: [
      { start: '2026-11-16T20:00:00+08:00', hours: 16, target: 16 },
      { start: '2026-11-17T06:00:00+08:00', hours: 3, target: 16 },
    ],
    now: '2026-11-17T12:00:00+08:00',
    today: '2026-11-17',
    range: WEEK,
    expect: {
      statuses: { '2026-11-16': 'hit', '2026-11-17': 'miss' },
      currentStreak: 0,
      longestStreak: 1,
      longestFastHours: 16,
    },
  },
  {
    name: 'timezone: a fast at 00:30 Manila belongs to the Manila date, not the UTC date',
    tz: 'Asia/Manila',
    fasts: [{ start: '2026-11-16T00:30:00+08:00', hours: 16, target: 16 }],
    now: '2026-11-16T20:00:00+08:00',
    today: '2026-11-16',
    range: WEEK,
    expect: { statuses: { '2026-11-16': 'hit' }, currentStreak: 1, longestStreak: 1, longestFastHours: 16 },
  },
  {
    name: 'timezone: travelling keeps each fast on its own start-zone date',
    fasts: [
      { start: '2026-11-16T20:00:00+08:00', hours: 16, target: 16, tz: 'Asia/Manila' },
      // Flew to New York; 8 PM local on the 17th is 9 AM on the 18th in Manila.
      { start: '2026-11-17T20:00:00-05:00', hours: 16, target: 16, tz: 'America/New_York' },
    ],
    now: '2026-11-18T15:00:00-05:00',
    today: '2026-11-18',
    range: WEEK,
    expect: {
      statuses: { '2026-11-16': 'hit', '2026-11-17': 'hit', '2026-11-18': 'neutral' },
      currentStreak: 2,
      longestStreak: 2,
      longestFastHours: 16,
    },
  },
  {
    name: 'timezone: a fast spanning the end of daylight saving is measured in real hours',
    tz: 'America/New_York',
    fasts: [
      // 8 PM EDT on Oct 31 → 30 real hours → 1 AM EST on Nov 2.
      { start: '2026-10-31T20:00:00-04:00', hours: 30, target: 24 },
    ],
    now: '2026-11-02T12:00:00-05:00',
    today: '2026-11-02',
    range: { from: '2026-10-26', to: '2026-11-01' },
    expect: {
      statuses: { '2026-10-31': 'hit', '2026-11-01': 'neutral', '2026-11-02': 'neutral' },
      currentStreak: 1,
      longestStreak: 1,
      longestFastHours: 30,
    },
  },
  {
    name: 'a fast ending exactly at midnight does not cover the next day',
    fasts: [{ start: '2026-11-16T08:00:00+08:00', hours: 16, target: 16 }],
    now: '2026-11-17T09:00:00+08:00',
    today: '2026-11-17',
    range: WEEK,
    expect: { statuses: { '2026-11-16': 'hit' }, currentStreak: 1, longestStreak: 1, longestFastHours: 16 },
  },
  {
    name: 'multi-day: 36h hit, start day hit and covered days neutral',
    fasts: [{ start: '2026-11-16T20:00:00+08:00', hours: 36, target: 36 }],
    now: '2026-11-18T10:00:00+08:00',
    today: '2026-11-18',
    range: WEEK,
    expect: {
      statuses: { '2026-11-16': 'hit', '2026-11-17': 'neutral', '2026-11-18': 'neutral' },
      currentStreak: 1,
      longestStreak: 1,
      longestFastHours: 36,
    },
  },
  {
    name: 'multi-day: 48h keeps the streak going across covered days',
    fasts: [
      { start: '2026-11-15T20:00:00+08:00', hours: 16, target: 16 },
      { start: '2026-11-16T20:00:00+08:00', hours: 48, target: 48 },
    ],
    now: '2026-11-19T10:00:00+08:00',
    today: '2026-11-19',
    range: { from: '2026-11-15', to: '2026-11-21' },
    expect: {
      statuses: {
        '2026-11-15': 'hit',
        '2026-11-16': 'hit',
        '2026-11-17': 'neutral',
        '2026-11-18': 'neutral',
      },
      currentStreak: 2,
      longestStreak: 2,
      longestFastHours: 48,
    },
  },
  {
    name: 'multi-day: missed 72h goal is a miss but covered days stay neutral',
    fasts: [
      { start: '2026-11-15T20:00:00+08:00', hours: 16, target: 16 },
      { start: '2026-11-16T20:00:00+08:00', hours: 48, target: 72 },
    ],
    now: '2026-11-19T10:00:00+08:00',
    today: '2026-11-19',
    range: { from: '2026-11-15', to: '2026-11-21' },
    expect: {
      statuses: {
        '2026-11-15': 'hit',
        '2026-11-16': 'miss',
        '2026-11-17': 'neutral',
        '2026-11-18': 'neutral',
      },
      currentStreak: 0,
      longestStreak: 1,
      longestFastHours: 48,
    },
  },
  {
    name: 'multi-day: 72h hit covers three days',
    fasts: [{ start: '2026-11-16T08:00:00+08:00', hours: 72, target: 72 }],
    now: '2026-11-19T09:00:00+08:00',
    today: '2026-11-19',
    range: WEEK,
    expect: {
      statuses: {
        '2026-11-16': 'hit',
        '2026-11-17': 'neutral',
        '2026-11-18': 'neutral',
        '2026-11-19': 'neutral',
      },
      currentStreak: 1,
      longestStreak: 1,
      longestFastHours: 72,
    },
  },
  {
    name: 'an active multi-day fast in the middle of a streak does not break it',
    fasts: [
      { start: '2026-11-14T20:00:00+08:00', hours: 16, target: 16 },
      { start: '2026-11-15T20:00:00+08:00', hours: 16, target: 16 },
      { start: '2026-11-16T08:00:00+08:00', hours: null, target: 72 },
    ],
    now: '2026-11-18T12:00:00+08:00',
    today: '2026-11-18',
    range: { from: '2026-11-14', to: '2026-11-20' },
    expect: {
      statuses: {
        '2026-11-14': 'hit',
        '2026-11-15': 'hit',
        '2026-11-16': 'pending',
        '2026-11-17': 'neutral',
        '2026-11-18': 'neutral',
      },
      currentStreak: 2,
      longestStreak: 2,
      longestFastHours: 16,
    },
  },
  {
    name: 'a new fast on the day a multi-day fast ends judges that day on the new fast (hit)',
    fasts: [
      { start: '2026-11-16T20:00:00+08:00', hours: 48, target: 48 },
      { start: '2026-11-18T21:00:00+08:00', hours: 16, target: 16 },
    ],
    now: '2026-11-19T15:00:00+08:00',
    today: '2026-11-19',
    range: WEEK,
    expect: {
      statuses: {
        '2026-11-16': 'hit',
        '2026-11-17': 'neutral',
        '2026-11-18': 'hit',
        '2026-11-19': 'neutral',
      },
      currentStreak: 2,
      longestStreak: 2,
      longestFastHours: 48,
    },
  },
  {
    name: 'a new fast on the day a multi-day fast ends judges that day on the new fast (miss)',
    fasts: [
      { start: '2026-11-16T20:00:00+08:00', hours: 48, target: 48 },
      { start: '2026-11-18T21:00:00+08:00', hours: 2, target: 16 },
    ],
    now: '2026-11-19T15:00:00+08:00',
    today: '2026-11-19',
    range: WEEK,
    expect: {
      statuses: { '2026-11-16': 'hit', '2026-11-17': 'neutral', '2026-11-18': 'miss' },
      currentStreak: 0,
      longestStreak: 1,
      longestFastHours: 48,
    },
  },
  {
    name: 'longest streak counts only days inside the period',
    fasts: ['20', '21', '22', '23', '24'].map((d) => ({
      start: `2026-11-${d}T08:00:00+08:00`,
      hours: 16,
      target: 16,
    })),
    now: '2026-11-24T23:00:00+08:00',
    today: '2026-11-24',
    range: { from: '2026-11-23', to: '2026-11-29' },
    expect: { currentStreak: 5, longestStreak: 2, longestFastHours: 16 },
  },
  {
    name: 'challenge goal overrides each fast’s own goal',
    fasts: [
      { start: '2026-11-16T20:00:00+08:00', hours: 14, target: 16 },
      { start: '2026-11-17T20:00:00+08:00', hours: 14, target: 16 },
    ],
    now: '2026-11-18T20:00:00+08:00',
    today: '2026-11-18',
    range: NOV,
    targetHours: 12,
    expect: {
      statuses: { '2026-11-16': 'hit', '2026-11-17': 'hit', '2026-11-18': 'neutral' },
      currentStreak: 2,
      longestStreak: 2,
      longestFastHours: 14,
    },
  },
  {
    name: 'no fasts at all',
    fasts: [],
    now: '2026-11-18T20:00:00+08:00',
    today: '2026-11-18',
    range: NOV,
    expect: { statuses: {}, currentStreak: 0, longestStreak: 0, longestFastHours: 0 },
  },
];
