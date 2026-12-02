import { OfflineError } from '@/lib/data/types';

/** A short, specific message for an error, in the interface's voice. */
export function errorMessage(e: unknown): string {
  if (e instanceof OfflineError) return e.message;
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : '';
  if (/network request failed|failed to fetch|fetch failed|timeout/i.test(msg)) {
    return 'No internet connection. Connect and try again.';
  }
  if (/sign in required|jwt|not authenticated/i.test(msg)) return 'Your session ended. Sign in again.';
  return msg || 'Something went wrong. Try again.';
}
