/**
 * Slip reports: when each habit timer was reset, grouped by day or month. Pure, so
 * the counting can be tested; features/reports/HabitSlips.tsx draws it.
 */
import { chartRange } from '@/features/reports/period';
import { addDays, eachDay, localDateOf, type DateRange, type LocalDate } from '@/lib/metrics';
import { HABIT_KINDS, type HabitKind } from './catalog';
import type { HabitStreak } from './streaks';

export type SlipPeriod = 'week' | 'month' | 'year';

export interface Slip {
  kind: HabitKind;
  /** The local day it happened on. */
  date: LocalDate;
}

/** Every reset. A slip ends one streak where the next streak of that habit starts. */
export function slipsOf(streaks: HabitStreak[], timeZone: string): Slip[] {
  const starts = new Set(streaks.map((s) => `${s.kind}|${s.startedAt}`));
  return streaks
    .filter((s) => s.endedAt !== null && starts.has(`${s.kind}|${s.endedAt}`))
    .map((s) => ({ kind: s.kind, date: localDateOf(s.endedAt!, timeZone) }));
}

/** The week (Mon–Sun), month or year `offset` periods from the one containing `today`. */
export function slipRange(period: SlipPeriod, today: LocalDate, offset: number): DateRange {
  if (period !== 'year') return chartRange(period, today, offset);
  const year = Number(today.slice(0, 4)) + offset;
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export interface Bucket {
  /** First and last day it covers. */
  from: LocalDate;
  to: LocalDate;
}

/** Days for a week or month; months for a year. */
export function bucketsOf(period: SlipPeriod, range: DateRange): Bucket[] {
  if (period !== 'year') return eachDay(range.from, range.to).map((d) => ({ from: d, to: d }));
  const year = range.from.slice(0, 4);
  return Array.from({ length: 12 }, (_, i) => {
    const m = String(i + 1).padStart(2, '0');
    const next = i === 11 ? `${Number(year) + 1}-01-01` : `${year}-${String(i + 2).padStart(2, '0')}-01`;
    return { from: `${year}-${m}-01`, to: addDays(next, -1) };
  });
}

export interface HabitSlipRow {
  kind: HabitKind;
  total: number;
  /** Slips per bucket, in order. */
  counts: number[];
  /** The day this habit was first tracked: earlier buckets weren't being tracked. */
  since: LocalDate;
}

export interface SlipReport {
  rows: HabitSlipRow[];
  total: number;
  /** Days in the period, up to today and since tracking began, with no slip at all. */
  slipFreeDays: number;
  /** The habit slipped most, if any slipped. Ties go to the catalog order. */
  most: HabitKind | null;
}

/**
 * Slips per habit for a period. Lists the habits tracked at some point during it
 * (still running or with a streak overlapping the period), in the catalog's order.
 */
export function slipReport(
  streaks: HabitStreak[],
  period: SlipPeriod,
  range: DateRange,
  today: LocalDate,
  timeZone: string,
): SlipReport {
  const buckets = bucketsOf(period, range);
  const slips = slipsOf(streaks, timeZone).filter((s) => s.date >= range.from && s.date <= range.to);

  const trackedIn = (kind: HabitKind) =>
    streaks.some(
      (s) =>
        s.kind === kind &&
        localDateOf(s.startedAt, timeZone) <= range.to &&
        (s.endedAt === null || localDateOf(s.endedAt, timeZone) >= range.from),
    );

  const rows = HABIT_KINDS.filter(trackedIn).map((kind): HabitSlipRow => {
    const mine = slips.filter((s) => s.kind === kind);
    const since = streaks
      .filter((s) => s.kind === kind)
      .map((s) => localDateOf(s.startedAt, timeZone))
      .reduce((a, b) => (b < a ? b : a));
    return {
      kind,
      since,
      total: mine.length,
      counts: buckets.map((b) => mine.filter((s) => s.date >= b.from && s.date <= b.to).length),
    };
  });

  const firstTracked = streaks.reduce<LocalDate | null>((min, s) => {
    const d = localDateOf(s.startedAt, timeZone);
    return min === null || d < min ? d : min;
  }, null);
  const from = firstTracked && firstTracked > range.from ? firstTracked : range.from;
  const to = today < range.to ? today : range.to;
  const slipDays = new Set(slips.map((s) => s.date));
  const slipFreeDays = firstTracked ? eachDay(from, to).filter((d) => !slipDays.has(d)).length : 0;

  let most: HabitSlipRow | null = null;
  for (const r of rows) if (r.total > 0 && (!most || r.total > most.total)) most = r;

  return { rows, total: slips.length, slipFreeDays, most: most?.kind ?? null };
}
