/**
 * Guest data, stored only on this device in AsyncStorage (brief §2a). Metrics run
 * on-device with the same rules as Postgres (lib/metrics).
 */
import { DEFAULT_PROTOCOL } from '@/features/fasting/protocol';
import { newId } from '@/lib/device';
import { computeStats, dailyBars, localDateOf, type Fast } from '@/lib/metrics';
import { readJSON, removeKeys, writeJSON } from '@/lib/storage';
import { applyReset, runningStreak } from '@/features/habits/streaks';
import {
  ActiveFastExistsError,
  type FastingRepository,
  type HabitRepository,
  type HabitStreak,
  type Settings,
  type SettingsRepository,
} from './types';

const FASTS = 'guest:fasts';
const SETTINGS = 'guest:settings';
const HABITS = 'guest:habits';

export const DEFAULT_SETTINGS: Settings = {
  fastingHours: DEFAULT_PROTOCOL.fastingHours,
  protocolLabel: DEFAULT_PROTOCOL.label,
  themePreference: 'system',
};

// Writes run one after another so two quick taps can't both start a fast.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

export async function readGuestFasts(): Promise<Fast[]> {
  return (await readJSON<Fast[]>(FASTS)) ?? [];
}

export async function readGuestHabits(): Promise<HabitStreak[]> {
  return (await readJSON<HabitStreak[]>(HABITS)) ?? [];
}

/** Removes only the guest's fasts (the "discard" choice at sign-in). */
export function clearGuestFasts(): Promise<void> {
  return serial(() => removeKeys([FASTS]));
}

/** Removes the guest's habit streaks (after they were added to an account). */
export function clearGuestHabits(): Promise<void> {
  return serial(() => removeKeys([HABITS]));
}

/** Removes all guest fasts, habits and settings from the device. */
export function clearGuestData(): Promise<void> {
  return serial(() => removeKeys([FASTS, SETTINGS, HABITS]));
}

export const localFastingRepository: FastingRepository = {
  kind: 'local',

  async getActiveFast() {
    return (await readGuestFasts()).find((f) => f.endedAt === null) ?? null;
  },

  startFast({ startedAt, targetHours, startTimezone }) {
    return serial(async () => {
      const fasts = await readGuestFasts();
      if (fasts.some((f) => f.endedAt === null)) throw new ActiveFastExistsError();
      const fast: Fast = {
        id: newId(),
        startedAt: startedAt.toISOString(),
        endedAt: null,
        targetHours,
        startLocalDate: localDateOf(startedAt, startTimezone),
        startTimezone,
      };
      await writeJSON(FASTS, [...fasts, fast]);
      return fast;
    });
  },

  endFast(id, endedAt) {
    return serial(async () => {
      const fasts = await readGuestFasts();
      const fast = fasts.find((f) => f.id === id);
      if (!fast) throw new Error('That fast no longer exists.');
      if (fast.endedAt !== null) return fast;
      const ended: Fast = {
        ...fast,
        // Never end before it started, even if the clock moved.
        endedAt: new Date(Math.max(endedAt.getTime(), Date.parse(fast.startedAt) + 1000)).toISOString(),
      };
      await writeJSON(FASTS, fasts.map((f) => (f.id === id ? ended : f)));
      return ended;
    });
  },

  async getDailyBars(range, now) {
    return dailyBars(await readGuestFasts(), range, now);
  },

  async getStats(range, today, now) {
    return computeStats(await readGuestFasts(), range, { today, now });
  },
};

export const localHabitRepository: HabitRepository = {
  kind: 'local',

  listStreaks: readGuestHabits,

  startHabit(habit) {
    return serial(async () => {
      const streaks = await readGuestHabits();
      const running = runningStreak(streaks, habit);
      if (running) return running;
      const streak: HabitStreak = { id: newId(), kind: habit, startedAt: new Date().toISOString(), endedAt: null };
      await writeJSON(HABITS, [...streaks, streak]);
      return streak;
    });
  },

  resetHabit(habit) {
    return serial(async () => {
      const streaks = await readGuestHabits();
      if (!runningStreak(streaks, habit)) throw new Error('That habit isn’t being tracked.');
      const next = applyReset(streaks, habit, new Date(), newId());
      await writeJSON(HABITS, next);
      return runningStreak(next, habit)!;
    });
  },

  stopHabit(habit) {
    return serial(async () => {
      const streaks = await readGuestHabits();
      const now = new Date().toISOString();
      await writeJSON(
        HABITS,
        streaks.map((s) => (s.kind === habit && s.endedAt === null ? { ...s, endedAt: now } : s)),
      );
    });
  },
};

export const localSettingsRepository: SettingsRepository = {
  kind: 'local',

  async getSettings() {
    return { ...DEFAULT_SETTINGS, ...(await readJSON<Partial<Settings>>(SETTINGS)) };
  },

  updateSettings(patch) {
    return serial(async () => {
      const current = { ...DEFAULT_SETTINGS, ...(await readJSON<Partial<Settings>>(SETTINGS)) };
      await writeJSON(SETTINGS, { ...current, ...patch });
    });
  },
};
