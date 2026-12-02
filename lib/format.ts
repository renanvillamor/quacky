/** Display helpers for times and durations. */
import type { LocalDate } from '@/lib/metrics';

const pad = (n: number) => String(n).padStart(2, '0');

/** "12:41:07". Hours keep counting past 24 ("36:00:00") because fasts can be long. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** "3h 19m", "45m", "2d 4h" for long spans. */
export function formatSpan(ms: number): string {
  const totalMin = Math.max(0, Math.floor(ms / 60_000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return h > 0 ? `${d}d ${h}h` : `${d}d`;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  return `${m}m`;
}

/** "16.5 hours" style, for summaries and leaderboards. */
export function formatHours(hours: number): string {
  const rounded = Math.round(hours * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${text} ${rounded === 1 ? 'hour' : 'hours'}`;
}

/** Compact hours for chart labels and tiles: "16h", "16.5h". */
export function formatHoursShort(hours: number): string {
  const rounded = Math.round(hours * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}h`;
}

export function formatTime(d: Date): string {
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** "8:30 PM", "tomorrow at 8:30 PM", "Wed at 8:30 PM", or "Dec 3 at 8:30 PM". */
export function formatWhen(target: Date, now: Date = new Date()): string {
  const dayDiff = Math.round(
    (startOfDay(target).getTime() - startOfDay(now).getTime()) / 86_400_000,
  );
  const time = formatTime(target);
  if (dayDiff === 0) return `today at ${time}`;
  if (dayDiff === 1) return `tomorrow at ${time}`;
  if (dayDiff > 1 && dayDiff < 7) {
    return `${target.toLocaleDateString(undefined, { weekday: 'short' })} at ${time}`;
  }
  return `${target.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} at ${time}`;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** "Mon 16 Nov" style label for a calendar date. */
export function formatLocalDate(date: LocalDate, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }): string {
  // Noon UTC keeps the date stable in every zone.
  return new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' });
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
