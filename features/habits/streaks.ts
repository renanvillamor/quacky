/**
 * Habit streak rules, shared by the phone (guest) and the Supabase-backed account.
 * A streak runs from when tracking starts (or the last slip) to the next slip, or to
 * when tracking stops. ended_at null = running.
 */
import { DEFAULT_HABITS, HABIT_KINDS, type HabitKind } from './catalog';

export interface HabitStreak {
  id: string;
  kind: HabitKind;
  startedAt: string;
  endedAt: string | null;
}

const lengthMs = (s: HabitStreak, now: number) =>
  Math.max(0, (s.endedAt ? Date.parse(s.endedAt) : now) - Date.parse(s.startedAt));

/** The running streak for a habit, if it is being tracked. */
export function runningStreak(streaks: HabitStreak[], kind: HabitKind): HabitStreak | null {
  return streaks.find((s) => s.kind === kind && s.endedAt === null) ?? null;
}

/** The longest streak for a habit, the running one included. */
export function bestStreakMs(streaks: HabitStreak[], kind: HabitKind, now: Date): number {
  let best = 0;
  for (const s of streaks) if (s.kind === kind) best = Math.max(best, lengthMs(s, now.getTime()));
  return best;
}

/** How many times the timer was reset (slips), not counting stops. */
export function slipCount(streaks: HabitStreak[], kind: HabitKind): number {
  const ofKind = streaks.filter((s) => s.kind === kind && s.endedAt !== null);
  // A slip is an ended streak followed straight away by the next one.
  return ofKind.filter((s) => streaks.some((n) => n.kind === kind && n.startedAt === s.endedAt)).length;
}

/** Habits being tracked, in the catalog's order so tiles don't jump around. */
export function trackedKinds(streaks: HabitStreak[]): HabitKind[] {
  return HABIT_KINDS.filter((k) => runningStreak(streaks, k));
}

/** "04:12:09" under a day, "3d 04:12:09" after. */
export function formatCounter(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86_400);
  const h = Math.floor((total % 86_400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const clock = `${pad(h)}:${pad(m)}:${pad(s)}`;
  return d > 0 ? `${d}d ${clock}` : clock;
}

/** A slip, applied locally: ends the running streak at `at` and starts the next. */
export function applyReset(streaks: HabitStreak[], kind: HabitKind, at: Date, newId: string): HabitStreak[] {
  const iso = at.toISOString();
  const running = runningStreak(streaks, kind);
  if (!running) return streaks;
  // Never end before it started, even if the clock moved.
  const end = Date.parse(iso) < Date.parse(running.startedAt) ? running.startedAt : iso;
  return [
    ...streaks.map((s) => (s.id === running.id ? { ...s, endedAt: end } : s)),
    { id: newId, kind, startedAt: end, endedAt: null },
  ];
}


/**
 * Default habits that have never been tracked, so they should be started. Once one
 * has been tracked (even if stopped since), it is never started again by itself.
 */
export function defaultsToStart(streaks: HabitStreak[]): HabitKind[] {
  return DEFAULT_HABITS.filter((k) => !streaks.some((s) => s.kind === k));
}
