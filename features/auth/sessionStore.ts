import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import { asyncJSONStorage, storageKey } from '@/lib/storage';

export type SessionMode = 'guest' | 'signedIn';

interface SessionState {
  mode: SessionMode;
  userId: string | null;
  /** Set at sign-up; null in guest mode. */
  username: string | null;
  avatarUrl: string | null;
  hasHydrated: boolean;

  /** Switch to the account. Called once sign-in (including the guest-data choice) is done. */
  enterAccount: (a: { userId: string; username: string | null; avatarUrl: string | null }) => void;
  setProfile: (p: { username?: string | null; avatarUrl?: string | null }) => void;
  enterGuest: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    immer((set) => ({
      mode: 'guest',
      userId: null,
      username: null,
      avatarUrl: null,
      hasHydrated: false,

      enterAccount: (a) =>
        set((s) => {
          s.mode = 'signedIn';
          s.userId = a.userId;
          s.username = a.username;
          s.avatarUrl = a.avatarUrl;
        }),
      setProfile: (p) =>
        set((s) => {
          if (p.username !== undefined) s.username = p.username;
          if (p.avatarUrl !== undefined) s.avatarUrl = p.avatarUrl;
        }),
      enterGuest: () =>
        set((s) => {
          s.mode = 'guest';
          s.userId = null;
          s.username = null;
          s.avatarUrl = null;
        }),
    })),
    {
      name: storageKey('session'),
      storage: asyncJSONStorage,
      partialize: ({ mode, userId, username, avatarUrl }) => ({ mode, userId, username, avatarUrl }),
      onRehydrateStorage: () => () => useSessionStore.setState({ hasHydrated: true }),
    },
  ),
);

export const useIsGuest = () => useSessionStore((s) => s.mode === 'guest');
