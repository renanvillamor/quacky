import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import { asyncJSONStorage, storageKey } from '@/lib/storage';
import type { ThemePreference } from './tokens';

interface PreferencesState {
  /** Device copy of the theme choice. Signed-in users also save it to their profile. */
  themePreference: ThemePreference;
  hasHydrated: boolean;
  setThemePreference: (pref: ThemePreference) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    immer((set) => ({
      themePreference: 'system',
      hasHydrated: false,
      setThemePreference: (pref) =>
        set((s) => {
          s.themePreference = pref;
        }),
    })),
    {
      name: storageKey('preferences'),
      storage: asyncJSONStorage,
      partialize: (s) => ({ themePreference: s.themePreference }),
      onRehydrateStorage: () => () => {
        usePreferencesStore.setState({ hasHydrated: true });
      },
    },
  ),
);
