import { router } from 'expo-router';

import { usePendingAction, type PendingAction } from './pendingAction';
import { useSessionStore } from './sessionStore';

/**
 * For actions that need an account (brief §2a). Signed in: returns true and the caller
 * continues. Guest: remembers the action, opens sign-in (which explains why), and
 * returns false; the action resumes after sign-in.
 */
export function requireAccount(action: PendingAction): boolean {
  if (useSessionStore.getState().mode === 'signedIn') return true;
  usePendingAction.getState().set(action);
  router.push('/auth/sign-in');
  return false;
}
