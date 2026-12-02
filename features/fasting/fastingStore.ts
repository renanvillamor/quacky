import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import { getRepositories } from '@/lib/data';
import { deviceTimeZone } from '@/lib/device';
import { durationHours, fastHitGoal, type Fast } from '@/lib/metrics';
import { asyncJSONStorage, storageKey } from '@/lib/storage';
import {
  cancelAllReminders,
  cancelReminders,
  ensureNotificationPermission,
  scheduleFastReminders,
  type PermissionResult,
} from './notifications';
import { useSettingsStore } from './settingsStore';

export interface FastSummary {
  fast: Fast;
  hours: number;
  hitGoal: boolean;
}

interface FastingState {
  /** Cached copy of the active fast so the timer shows instantly, even offline. */
  activeFast: Fast | null;
  /** Scheduled reminder notifications for the active fast. */
  reminderIds: string[];
  /** The fast those reminders belong to; reminders are rescheduled when it changes. */
  remindersFor: string | null;
  /** Set once the notification question has been asked (first Start fast). */
  notificationPermission: PermissionResult | null;
  /** Shown after ending a fast; cleared when dismissed. */
  lastSummary: FastSummary | null;

  /** Reloads the active fast from the current repository and re-schedules its reminders. */
  refresh: () => Promise<void>;
  start: () => Promise<Fast>;
  end: () => Promise<FastSummary>;
  /** Re-plans the active fast's reminders (after the reminder settings change). */
  rescheduleReminders: () => Promise<void>;
  /** Records the answer when notifications are asked for outside Start fast. */
  setNotificationPermission: (p: PermissionResult) => void;
  dismissSummary: () => void;
  /** Forget everything cached for the previous session (sign-in/sign-out). */
  reset: () => Promise<void>;
}

export const useFastingStore = create<FastingState>()(
  persist(
    immer((set, get) => {
      /** Cancels the current reminders and schedules `fast`'s (none if null). */
      const replaceReminders = async (fast: Fast | null) => {
        await cancelReminders(get().reminderIds);
        const ids = fast ? await scheduleFastReminders(fast).catch(() => []) : [];
        set((s) => {
          s.reminderIds = ids;
          s.remindersFor = fast?.id ?? null;
        });
      };

      return {
        activeFast: null,
        reminderIds: [],
        remindersFor: null,
        notificationPermission: null,
        lastSummary: null,

        refresh: async () => {
          const active = await getRepositories().fasting.getActiveFast();
          set((s) => {
            s.activeFast = active;
          });
          // The active fast changed (another phone, reinstall, sign-in): reschedule.
          if (get().remindersFor !== (active?.id ?? null)) await replaceReminders(active);
        },

        start: async () => {
          if (get().notificationPermission === null) {
            const permission = await ensureNotificationPermission();
            set((s) => {
              s.notificationPermission = permission;
            });
          }
          const { fastingHours } = useSettingsStore.getState().protocol;
          const fast = await getRepositories().fasting.startFast({
            startedAt: new Date(),
            targetHours: fastingHours,
            startTimezone: deviceTimeZone(),
          });
          set((s) => {
            s.activeFast = fast;
            s.lastSummary = null;
          });
          await replaceReminders(fast);
          return fast;
        },

        end: async () => {
          const active = get().activeFast;
          if (!active) throw new Error('No fast is running.');
          const ended = await getRepositories().fasting.endFast(active.id, new Date());
          await replaceReminders(null);
          const summary: FastSummary = {
            fast: ended,
            hours: durationHours(ended) ?? 0,
            hitGoal: fastHitGoal(ended),
          };
          set((s) => {
            s.activeFast = null;
            s.lastSummary = summary;
          });
          return summary;
        },

        rescheduleReminders: () => replaceReminders(get().activeFast),

        setNotificationPermission: (p) =>
          set((s) => {
            s.notificationPermission = p;
          }),

        dismissSummary: () =>
          set((s) => {
            s.lastSummary = null;
          }),

        reset: async () => {
          await cancelAllReminders();
          set((s) => {
            s.activeFast = null;
            s.reminderIds = [];
            s.remindersFor = null;
            s.lastSummary = null;
          });
        },
      };
    }),
    {
      name: storageKey('fasting'),
      storage: asyncJSONStorage,
      version: 1,
      // v0 kept a single goal notification id.
      migrate: (persisted, version) => {
        const old = (persisted ?? {}) as { activeFast?: Fast | null; notificationId?: string | null };
        if (version === 0) {
          return {
            ...old,
            reminderIds: old.notificationId ? [old.notificationId] : [],
            remindersFor: old.notificationId ? (old.activeFast?.id ?? null) : null,
          } as unknown as FastingState;
        }
        return persisted as FastingState;
      },
      partialize: ({ activeFast, reminderIds, remindersFor, notificationPermission }) => ({
        activeFast,
        reminderIds,
        remindersFor,
        notificationPermission,
      }),
    },
  ),
);
