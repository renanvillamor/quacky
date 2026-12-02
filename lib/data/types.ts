/**
 * The data-access contract (brief §2a). Screens use these interfaces only; whether
 * data lives on the device (guest) or in Supabase (signed in) is decided in
 * lib/data/index.ts.
 */
import type { ProtocolLabel } from '@/features/fasting/protocol';
import type { HabitKind } from '@/features/habits/catalog';
import type { HabitStreak } from '@/features/habits/streaks';
import type { DailyBar, DateRange, Fast, LocalDate, Stats } from '@/lib/metrics';
import type { ThemePreference } from '@/lib/theme/tokens';

export type { Fast, HabitStreak };

export interface Settings {
  fastingHours: number;
  protocolLabel: ProtocolLabel;
  themePreference: ThemePreference;
}

export interface StartFastInput {
  startedAt: Date;
  /** Copied from the current goal (brief §3). */
  targetHours: number;
  startTimezone: string;
}

export interface FastingRepository {
  readonly kind: 'local' | 'remote';
  getActiveFast(): Promise<Fast | null>;
  /** Fails with ActiveFastExistsError if a fast is already running. */
  startFast(input: StartFastInput): Promise<Fast>;
  endFast(id: string, endedAt: Date): Promise<Fast>;
  /** One bar per day in range (brief §8). */
  getDailyBars(range: DateRange, now: Date): Promise<DailyBar[]>;
  /** Streaks and longest fast for a period; current streak is as of `today`. */
  getStats(range: DateRange, today: LocalDate, now: Date): Promise<Stats>;
}

/** Habit streaks (features/habits). All of a person's streaks, running and past. */
export interface HabitRepository {
  readonly kind: 'local' | 'remote';
  listStreaks(): Promise<HabitStreak[]>;
  /** Starts tracking now; returns the running streak (the existing one if already tracked). */
  startHabit(habit: HabitKind): Promise<HabitStreak>;
  /** A slip: ends the running streak now and returns the new one. */
  resetHabit(habit: HabitKind): Promise<HabitStreak>;
  /** Stops tracking; past streaks are kept. */
  stopHabit(habit: HabitKind): Promise<void>;
}

export interface SettingsRepository {
  readonly kind: 'local' | 'remote';
  getSettings(): Promise<Settings>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
}

export class ActiveFastExistsError extends Error {
  constructor() {
    super('A fast is already running.');
    this.name = 'ActiveFastExistsError';
  }
}

export class OfflineError extends Error {
  constructor() {
    super('No internet connection. Connect and try again.');
    this.name = 'OfflineError';
  }
}
