/**
 * The single source of truth for Quacky's fasting metrics (brief §5).
 * `supabase/migrations/*_metrics.sql` implements the same rules in Postgres, and
 * `__tests__/metrics.sql.test.ts` runs the shared cases against both.
 */
import {
  addDays,
  diffDays,
  eachDay,
  endOfMonth,
  localDateOf,
  startOfIsoWeek,
  startOfMonth,
  type LocalDate,
} from './dates';

export * from './dates';

export interface Fast {
  id: string;
  /** ISO timestamp. */
  startedAt: string;
  /** ISO timestamp, or null while the fast is running. */
  endedAt: string | null;
  /** The goal copied onto the fast when it started. */
  targetHours: number;
  /** Local calendar day the fast started on, in `startTimezone`. */
  startLocalDate: LocalDate;
  /** IANA zone of the device when the fast started. */
  startTimezone: string;
}

/**
 * - hit: a completed fast that started this day reached its goal
 * - miss: fasts started this day and none of the completed ones reached the goal
 * - pending: the only fast(s) started this day are still running
 * - neutral: no fast started this day, but an earlier one was running during it
 * - empty: nothing started and nothing running
 */
export type DayStatus = 'hit' | 'miss' | 'pending' | 'neutral' | 'empty';

export type Period = 'weekly' | 'monthly' | 'all_time';

const HOUR_MS = 3_600_000;

export function isCompleted(f: Fast): f is Fast & { endedAt: string } {
  return f.endedAt !== null;
}

/** Duration in hours. Active fasts have no duration. */
export function durationHours(f: Fast): number | null {
  if (!isCompleted(f)) return null;
  return (Date.parse(f.endedAt) - Date.parse(f.startedAt)) / HOUR_MS;
}

/** Whether a completed fast met `targetHours` (its own goal unless overridden). */
export function fastHitGoal(f: Fast, targetHours: number = f.targetHours): boolean {
  const d = durationHours(f);
  return d !== null && d >= targetHours;
}

/**
 * Days after the start day that the fast was running during, in its own time zone.
 * The end instant is exclusive: a fast ending exactly at midnight does not cover the
 * day that starts at that midnight.
 */
export function coveredDates(f: Fast, now: Date): LocalDate[] {
  const endMs = f.endedAt !== null ? Date.parse(f.endedAt) : now.getTime();
  if (endMs <= Date.parse(f.startedAt)) return [];
  const lastDay = localDateOf(endMs - 1, f.startTimezone);
  return eachDay(addDays(f.startLocalDate, 1), lastDay);
}

export interface StatusOptions {
  now: Date;
  /** Measure every fast against this goal instead of its own (challenges). */
  targetHours?: number;
}

/**
 * Status of every day touched by `fasts`. Days not in the map are `empty`.
 * Callers that scope fasts (e.g. a challenge's date range) filter them first.
 */
export function dayStatuses(fasts: Fast[], { now, targetHours }: StatusOptions): Map<LocalDate, DayStatus> {
  const started = new Map<LocalDate, Fast[]>();
  for (const f of fasts) {
    const list = started.get(f.startLocalDate) ?? [];
    list.push(f);
    started.set(f.startLocalDate, list);
  }

  const out = new Map<LocalDate, DayStatus>();
  for (const [date, list] of started) {
    const done = list.filter(isCompleted);
    if (done.some((f) => fastHitGoal(f, targetHours ?? f.targetHours))) out.set(date, 'hit');
    else if (list.some((f) => !isCompleted(f))) out.set(date, 'pending');
    else out.set(date, 'miss');
  }

  for (const f of fasts) {
    for (const date of coveredDates(f, now)) {
      if (!started.has(date)) out.set(date, 'neutral');
    }
  }
  return out;
}

const statusOf = (m: Map<LocalDate, DayStatus>, d: LocalDate): DayStatus => m.get(d) ?? 'empty';

/** Hit days, neutral and pending days are skipped, miss and empty break. */
function breaks(s: DayStatus) {
  return s === 'miss' || s === 'empty';
}

/**
 * Consecutive hit days counting back from `today`. Today itself never breaks the
 * streak unless it already has a completed fast that missed (status `miss`).
 */
export function currentStreak(statuses: Map<LocalDate, DayStatus>, today: LocalDate): number {
  const earliest = [...statuses.keys()].sort()[0];
  if (!earliest) return 0;

  let streak = 0;
  let day = today;
  const todayStatus = statusOf(statuses, today);
  if (todayStatus === 'miss') return 0;
  if (todayStatus === 'hit') streak = 1;
  day = addDays(day, -1);

  while (day >= earliest) {
    const s = statusOf(statuses, day);
    if (s === 'hit') streak++;
    else if (breaks(s)) break;
    day = addDays(day, -1);
  }
  return streak;
}

/** Longest run of hit days between `from` and `to` inclusive, skipping neutral/pending days. */
export function longestStreak(
  statuses: Map<LocalDate, DayStatus>,
  from: LocalDate,
  to: LocalDate,
): number {
  let best = 0;
  let run = 0;
  for (const day of eachDay(from, to)) {
    const s = statusOf(statuses, day);
    if (s === 'hit') best = Math.max(best, ++run);
    else if (breaks(s)) run = 0;
  }
  return best;
}

/** Longest completed fast (hours) among fasts that started between `from` and `to`. */
export function longestFastHours(fasts: Fast[], from: LocalDate, to: LocalDate): number {
  let best = 0;
  for (const f of fasts) {
    if (f.startLocalDate < from || f.startLocalDate > to) continue;
    const d = durationHours(f);
    if (d !== null && d > best) best = d;
  }
  return best;
}

export interface DateRange {
  from: LocalDate;
  to: LocalDate;
}

/** Date range of a period as of `today`. All-time starts at the earliest fast. */
export function periodRange(period: Period, today: LocalDate, fasts: Fast[] = []): DateRange {
  switch (period) {
    case 'weekly': {
      const from = startOfIsoWeek(today);
      return { from, to: addDays(from, 6) };
    }
    case 'monthly':
      return { from: startOfMonth(today), to: endOfMonth(today) };
    case 'all_time': {
      const earliest = fasts.map((f) => f.startLocalDate).sort()[0] ?? today;
      return { from: earliest < today ? earliest : today, to: today };
    }
  }
}

export interface Stats {
  currentStreak: number;
  longestStreak: number;
  /** Hours; 0 when there are no completed fasts in range. */
  longestFastHours: number;
}

export interface StatsOptions {
  today: LocalDate;
  now: Date;
  /** Challenge goal; omit for personal stats. */
  targetHours?: number;
}

/**
 * Stats for one period. Current streak is always measured as of `today`,
 * whatever the period (brief §8).
 */
export function computeStats(fasts: Fast[], range: DateRange, opts: StatsOptions): Stats {
  const statuses = dayStatuses(fasts, { now: opts.now, targetHours: opts.targetHours });
  return {
    currentStreak: currentStreak(statuses, opts.today),
    longestStreak: longestStreak(statuses, range.from, range.to),
    longestFastHours: longestFastHours(fasts, range.from, range.to),
  };
}

export interface DailyBar {
  date: LocalDate;
  /** Total hours of completed fasts that started this day. */
  hours: number;
  status: DayStatus;
  /** The goal that applies to this day: the highest target among its fasts, if any. */
  targetHours: number | null;
}

/** One bar per day for the Reports chart. */
export function dailyBars(fasts: Fast[], range: DateRange, now: Date): DailyBar[] {
  const statuses = dayStatuses(fasts, { now });
  return eachDay(range.from, range.to).map((date) => {
    const started = fasts.filter((f) => f.startLocalDate === date);
    const hours = started.reduce((sum, f) => sum + (durationHours(f) ?? 0), 0);
    const targets = started.map((f) => f.targetHours);
    return {
      date,
      hours,
      status: statusOf(statuses, date),
      targetHours: targets.length ? Math.max(...targets) : null,
    };
  });
}

/** Fasts whose start date falls within a challenge. */
export function fastsInRange(fasts: Fast[], range: DateRange): Fast[] {
  return fasts.filter((f) => f.startLocalDate >= range.from && f.startLocalDate <= range.to);
}

/** Days left in a challenge including today; 0 once finished. */
export function daysRemaining(endDate: LocalDate, today: LocalDate): number {
  return Math.max(0, diffDays(today, endDate) + 1);
}
