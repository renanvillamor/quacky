/**
 * Fasting reminders: which notifications a fast gets, and when. Pure, so the
 * schedule can be tested; features/fasting/notifications.ts does the scheduling.
 */
import type { Fast } from '@/lib/metrics';
import { formatGoalHours } from './protocol';

export const REMINDER_KINDS = ['halfway', 'twoHoursLeft', 'oneHourLeft', 'goal'] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export const REMINDER_LABELS: Record<ReminderKind, { title: string; detail: string }> = {
  halfway: { title: 'Halfway there', detail: 'When half your fasting time is done' },
  twoHoursLeft: { title: '2 hours to go', detail: 'Two hours before your goal' },
  oneHourLeft: { title: '1 hour to go', detail: 'One hour before your goal' },
  goal: { title: 'Goal reached', detail: 'When you reach your fasting goal' },
};

/** Before anyone changes them: only the goal, as before reminders were configurable. */
export const DEFAULT_REMINDERS: Record<ReminderKind, boolean> = {
  halfway: false,
  twoHoursLeft: false,
  oneHourLeft: false,
  goal: true,
};

export interface PlannedReminder {
  kind: ReminderKind;
  /** Epoch ms. */
  at: number;
  title: string;
  body: string;
}

const H = 3_600_000;

/**
 * The reminders to schedule for a fast. Skips ones already past, ones that would land
 * at the very start (e.g. "2 hours to go" on a 2-hour fast), and ones at the same
 * moment as another (a 4-hour fast's halfway point is also 2 hours to go).
 */
export function planReminders(
  fast: Fast,
  enabled: Record<ReminderKind, boolean>,
  now: number,
  formatTime: (d: Date) => string,
): PlannedReminder[] {
  const start = Date.parse(fast.startedAt);
  const goal = start + fast.targetHours * H;
  const goalText = formatGoalHours(fast.targetHours);
  const fastName = `${fast.targetHours}-hour`;
  const ends = formatTime(new Date(goal));

  const all: PlannedReminder[] = [
    {
      kind: 'halfway',
      at: start + (goal - start) / 2,
      title: 'Halfway there',
      body: `Half of your ${fastName} fast is done. Your goal is at ${ends}.`,
    },
    { kind: 'twoHoursLeft', at: goal - 2 * H, title: '2 hours to go', body: `Your ${fastName} goal is at ${ends}.` },
    { kind: 'oneHourLeft', at: goal - H, title: '1 hour to go', body: `Your ${fastName} goal is at ${ends}.` },
    {
      kind: 'goal',
      at: goal,
      title: 'Goal reached 🎉',
      body: `You've fasted ${goalText}. End your fast whenever you're ready.`,
    },
  ];

  const seen = new Set<number>();
  return all
    .filter((r) => enabled[r.kind] && r.at > now && r.at > start + 60_000)
    // At the same moment, the later kind ("2 hours to go" over "Halfway there") comes
    // first, so it is the one kept.
    .sort((a, b) => a.at - b.at || REMINDER_KINDS.indexOf(b.kind) - REMINDER_KINDS.indexOf(a.kind))
    .filter((r) => {
      if (seen.has(r.at)) return false;
      seen.add(r.at);
      return true;
    });
}
