import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import { asyncJSONStorage, storageKey } from '@/lib/storage';
import { DEFAULT_REMINDERS, type ReminderKind } from './reminders';

/**
 * Which fasting reminders this phone shows. Kept on the device (not the account):
 * notifications are per phone, like the permission to show them.
 */
interface ReminderState {
  enabled: Record<ReminderKind, boolean>;
  setEnabled: (kind: ReminderKind, on: boolean) => void;
}

export const useReminderStore = create<ReminderState>()(
  persist(
    immer((set) => ({
      enabled: { ...DEFAULT_REMINDERS },
      setEnabled: (kind, on) =>
        set((s) => {
          s.enabled[kind] = on;
        }),
    })),
    {
      name: storageKey('reminders'),
      storage: asyncJSONStorage,
      partialize: ({ enabled }) => ({ enabled }),
      // Kinds added in later versions get their default.
      merge: (persisted, current) => ({
        ...current,
        enabled: { ...DEFAULT_REMINDERS, ...(persisted as Partial<ReminderState> | undefined)?.enabled },
      }),
    },
  ),
);
