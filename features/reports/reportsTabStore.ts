import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { asyncJSONStorage, storageKey } from '@/lib/storage';

export const REPORT_TABS = [
  { value: 'fasting', label: 'Fasting' },
  { value: 'habits', label: 'Habits' },
  { value: 'leaderboard', label: 'Leaderboard' },
] as const;

export type ReportTab = (typeof REPORT_TABS)[number]['value'];

/** The Reports tab last viewed, so coming back opens where you left off. */
export const useReportsTab = create<{ tab: ReportTab; setTab: (tab: ReportTab) => void }>()(
  persist(
    (set) => ({
      tab: 'fasting',
      setTab: (tab) => set({ tab }),
    }),
    {
      name: storageKey('reportsTab'),
      storage: asyncJSONStorage,
      partialize: ({ tab }) => ({ tab }),
      // Ignore a stored value from a version with different tabs.
      merge: (persisted, current) => {
        const tab = (persisted as { tab?: string } | undefined)?.tab;
        return REPORT_TABS.some((t) => t.value === tab) ? { ...current, tab: tab as ReportTab } : current;
      },
    },
  ),
);
