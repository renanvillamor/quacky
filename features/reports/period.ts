import { addDays, endOfMonth, startOfIsoWeek, startOfMonth, type DateRange, type LocalDate } from '@/lib/metrics';

export type ChartPeriod = 'week' | 'month';

/** The week or month `offset` periods away from the one containing `today` (0 = current). */
export function chartRange(kind: ChartPeriod, today: LocalDate, offset: number): DateRange {
  if (kind === 'week') {
    const from = addDays(startOfIsoWeek(today), offset * 7);
    return { from, to: addDays(from, 6) };
  }
  const [y, m] = today.split('-').map(Number) as [number, number];
  const total = y * 12 + (m - 1) + offset;
  const first = `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}-01`;
  return { from: startOfMonth(first), to: endOfMonth(first) };
}

/**
 * "Nov 23 – Nov 29, 2026" (in the device locale's own order), or "November 2026".
 * Each end is formatted whole: splicing day and month pieces breaks in locales that
 * put the month first.
 */
export function formatRange(kind: ChartPeriod, r: DateRange): string {
  const d = (s: string, o: Intl.DateTimeFormatOptions) =>
    new Date(`${s}T12:00:00Z`).toLocaleDateString(undefined, { ...o, timeZone: 'UTC' });
  if (kind === 'month') return d(r.from, { month: 'long', year: 'numeric' });
  const sameYear = r.from.slice(0, 4) === r.to.slice(0, 4);
  const from = d(r.from, sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  return `${from} – ${d(r.to, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

/** A nice y-axis top and tick step that keeps multi-day fasts in view. */
export function yScale(maxValue: number): { top: number; step: number } {
  const v = Math.max(maxValue, 1);
  const step = v <= 12 ? 4 : v <= 24 ? 6 : v <= 48 ? 12 : v <= 96 ? 24 : 48;
  return { top: Math.ceil(v / step) * step, step };
}

/** The most common goal among the period's fasts, for the chart's goal line. */
export function typicalGoal(targets: (number | null)[], fallback: number): number {
  const counts = new Map<number, number>();
  for (const t of targets) if (t !== null) counts.set(t, (counts.get(t) ?? 0) + 1);
  let best = fallback;
  let bestCount = 0;
  for (const [t, c] of counts) if (c > bestCount) [best, bestCount] = [t, c];
  return best;
}
