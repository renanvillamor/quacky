import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import { getRepositories } from '@/lib/data';
import { asyncJSONStorage, storageKey } from '@/lib/storage';
import type { HabitKind } from './catalog';
import { defaultsToStart, type HabitStreak } from './streaks';

interface HabitState {
  /** Cached copy of every streak so counters show instantly, even offline. */
  streaks: HabitStreak[];

  /**
   * Reloads streaks from the current repository (phone or account), and starts the
   * default habits that have never been tracked there.
   */
  refresh: () => Promise<void>;
  start: (habit: HabitKind) => Promise<void>;
  reset: (habit: HabitKind) => Promise<void>;
  stop: (habit: HabitKind) => Promise<void>;
  /** Forget the previous session's streaks (sign-in/sign-out). */
  clear: () => void;
}

// One refresh at a time, so two screens loading together can't both start defaults.
let refreshing: Promise<void> | null = null;

export const useHabitStore = create<HabitState>()(
  persist(
    immer((set) => {
      const reload = async () => {
        const streaks = await getRepositories().habits.listStreaks();
        set((s) => {
          s.streaks = streaks;
        });
      };
      const refresh = async () => {
        const repo = getRepositories().habits;
        let streaks = await repo.listStreaks();
        const missing = defaultsToStart(streaks);
        if (missing.length > 0) {
          // startHabit returns the running streak if it already exists, so a retry is safe.
          // Each is tried on its own: one failing (e.g. a habit the server doesn't know
          // yet) must not block the rest. It is tried again on the next refresh.
          for (const kind of missing) await repo.startHabit(kind).catch(() => undefined);
          streaks = await repo.listStreaks();
        }
        set((s) => {
          s.streaks = streaks;
        });
      };
      return {
        streaks: [],
        refresh: () => {
          refreshing ??= refresh().finally(() => {
            refreshing = null;
          });
          return refreshing;
        },
        start: async (habit) => {
          await getRepositories().habits.startHabit(habit);
          await reload();
        },
        reset: async (habit) => {
          await getRepositories().habits.resetHabit(habit);
          await reload();
        },
        stop: async (habit) => {
          await getRepositories().habits.stopHabit(habit);
          await reload();
        },
        clear: () =>
          set((s) => {
            s.streaks = [];
          }),
      };
    }),
    {
      name: storageKey('habits'),
      storage: asyncJSONStorage,
      partialize: ({ streaks }) => ({ streaks }),
    },
  ),
);
