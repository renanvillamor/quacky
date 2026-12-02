import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import { getRepositories, type Settings } from '@/lib/data';
import { asyncJSONStorage, storageKey } from '@/lib/storage';
import { usePreferencesStore } from '@/lib/theme/preferencesStore';
import { DEFAULT_PROTOCOL, type Protocol } from './protocol';

interface SettingsState {
  /** Device copy of the goal. Guests: the real value. Signed in: cached from the profile. */
  protocol: Protocol;
  /** First-launch protocol choice is done (or skipped). */
  onboarded: boolean;
  hasHydrated: boolean;
  finishOnboarding: () => void;
  setProtocol: (p: Protocol) => Promise<void>;
  /** Apply settings loaded from the active repository (e.g. after sign-in). */
  applySettings: (s: Settings) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    immer((set, get) => ({
      protocol: DEFAULT_PROTOCOL,
      onboarded: false,
      hasHydrated: false,

      finishOnboarding: () =>
        set((s) => {
          s.onboarded = true;
        }),

      setProtocol: async (p) => {
        const previous = get().protocol;
        set((s) => {
          s.protocol = p;
        });
        try {
          await getRepositories().settings.updateSettings({ fastingHours: p.fastingHours, protocolLabel: p.label });
        } catch (e) {
          set((s) => {
            s.protocol = previous;
          });
          throw e;
        }
      },

      applySettings: (settings) => {
        set((s) => {
          s.protocol = { label: settings.protocolLabel, fastingHours: settings.fastingHours };
        });
        usePreferencesStore.getState().setThemePreference(settings.themePreference);
      },
    })),
    {
      name: storageKey('settings'),
      storage: asyncJSONStorage,
      partialize: ({ protocol, onboarded }) => ({ protocol, onboarded }),
      onRehydrateStorage: () => () => useSettingsStore.setState({ hasHydrated: true }),
    },
  ),
);
