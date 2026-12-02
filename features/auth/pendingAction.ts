import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

import { asyncJSONStorage, storageKey } from '@/lib/storage';

/**
 * Something a guest tried that needs an account (brief §2a). Kept through sign-in,
 * including an invite code typed by a guest (brief §6), then resumed.
 */
export type PendingAction =
  | { kind: 'backup' }
  | { kind: 'createChallenge' }
  | { kind: 'joinWithCode'; code: string }
  | { kind: 'joinLeaderboard' };

/** Why we're asking the guest to sign in, shown on the sign-in screen. */
export function reasonFor(action: PendingAction | null): { title: string; body: string } {
  switch (action?.kind) {
    case 'createChallenge':
      return {
        title: 'Start a challenge',
        body: 'Challenges are shared with other people, so they need an account. Your fasts on this phone can come with you.',
      };
    case 'joinWithCode':
      return {
        title: 'Join this challenge',
        body: `We'll keep your code (${action.code}) and join you up as soon as you’re in.`,
      };
    case 'joinLeaderboard':
      return {
        title: 'Join the leaderboard',
        body: 'Only people with an account appear on the leaderboard. Pick a username and your fasts can count.',
      };
    case 'backup':
    default:
      return {
        title: 'Back up your fasts',
        body: 'Right now your fasts live only on this phone. With an account they are saved online and come back if you change phones.',
      };
  }
}

interface PendingState {
  action: PendingAction | null;
  set: (a: PendingAction | null) => void;
}

export const usePendingAction = create<PendingState>()(
  persist(
    immer((set) => ({
      action: null,
      set: (a) =>
        set((s) => {
          s.action = a;
        }),
    })),
    { name: storageKey('pendingAction'), storage: asyncJSONStorage },
  ),
);
