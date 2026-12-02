/**
 * Accounts, guest-data handling and sign-out (brief §2b).
 *
 * Accounts use a username and password, with no email. Supabase Auth needs an email
 * address, so each username maps to an internal one at ACCOUNT_EMAIL_DOMAIN. Nothing
 * is ever sent there: "Confirm email" is off in Supabase, and the domain (a GitHub
 * Pages address) can't receive mail. The database takes the username from it
 * (handle_new_user).
 */
import { AuthApiError, type User } from '@supabase/supabase-js';
import { router } from 'expo-router';

import { useReportsTab } from '@/features/reports/reportsTabStore';
import { useFastingStore } from '@/features/fasting/fastingStore';
import { DEFAULT_PROTOCOL } from '@/features/fasting/protocol';
import { useSettingsStore } from '@/features/fasting/settingsStore';
import { remoteFastingRepository, remoteSettingsRepository } from '@/lib/data/remote';
import { useHabitStore } from '@/features/habits/habitStore';
import {
  clearGuestData,
  clearGuestFasts,
  clearGuestHabits,
  readGuestFasts,
  readGuestHabits,
} from '@/lib/data/local';
import type { Settings } from '@/lib/data/types';
import { queryClient } from '@/lib/network';
import { supabase } from '@/lib/supabase/client';
import { usePreferencesStore } from '@/lib/theme/preferencesStore';
import type { Fast } from '@/lib/metrics';
import { usePendingAction } from './pendingAction';
import { useSessionStore } from './sessionStore';

/** Never change this: existing accounts would no longer be able to sign in. */
const ACCOUNT_EMAIL_DOMAIN = 'renanvillamor.github.io';
export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
/** Keep in step with Supabase: Authentication > Sign In / Providers > Email > Minimum password length. */
export const MIN_PASSWORD_LENGTH = 8;

/** Lowercase, no spaces: what a username field should hold. */
export const normalizeUsername = (raw: string) => raw.toLowerCase().replace(/\s/g, '');
const accountEmail = (username: string) => `${normalizeUsername(username)}@${ACCOUNT_EMAIL_DOMAIN}`;

const SIGN_UP_NOT_READY =
  'New accounts can’t be created right now. Try again later.' +
  (__DEV__ ? ' (Developer: turn off "Confirm email" in Supabase.)' : '');

function authMessage(e: unknown): string {
  if (e instanceof AuthApiError) {
    switch (e.code) {
      case 'invalid_credentials':
        return 'That username and password don’t match.';
      case 'user_already_exists':
      case 'email_exists':
        return 'That username is taken. Try another.';
      case 'weak_password':
        return `Use a longer password: at least ${MIN_PASSWORD_LENGTH} characters.`;
      case 'email_address_invalid':
        return 'Use 3–20 lowercase letters, numbers or _ for your username.';
      case 'email_not_confirmed':
      case 'over_email_send_rate_limit':
      case 'signup_disabled':
        return SIGN_UP_NOT_READY;
    }
    if (e.status === 429) return 'Too many tries. Wait a minute, then try again.';
  }
  if (e instanceof Error && /network|fetch/i.test(e.message)) {
    return 'No internet connection. Connect and try again.';
  }
  return e instanceof Error && e.message ? e.message : 'Something went wrong. Try again.';
}

export class AuthFlowError extends Error {}

export interface VerifiedAccount {
  userId: string;
  username: string | null;
  avatarUrl: string | null;
  /** Created just now. */
  isNew: boolean;
  accountSettings: Settings;
  guestFasts: Fast[];
  accountHasActiveFast: boolean;
}

/** Creates the account and signs in. Does not switch modes; see finishSignIn. */
export async function signUp(username: string, password: string): Promise<VerifiedAccount> {
  const { data, error } = await supabase.auth.signUp({ email: accountEmail(username), password });
  if (error) throw new AuthFlowError(authMessage(error));
  // No session means Supabase wants the (non-existent) email confirmed first.
  if (!data.user || !data.session) throw new AuthFlowError(SIGN_UP_NOT_READY);
  return loadAccount(data.user, true);
}

/** Signs in to an existing account. Does not switch modes; see finishSignIn. */
export async function signIn(username: string, password: string): Promise<VerifiedAccount> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: accountEmail(username), password });
  if (error || !data.user) throw new AuthFlowError(authMessage(error));
  return loadAccount(data.user, false);
}

/** Gathers what the next steps (guest fasts, settings) need. */
async function loadAccount(user: User, isNew: boolean): Promise<VerifiedAccount> {
  const [{ data: profile, error: profileError }, guestFasts, active] = await Promise.all([
    supabase.rpc('get_my_profile'),
    readGuestFasts(),
    remoteFastingRepository.getActiveFast(),
  ]);
  if (profileError) throw new AuthFlowError(authMessage(profileError));
  const p = profile[0];

  return {
    userId: user.id,
    username: p?.username ?? null,
    avatarUrl: p?.avatar_url ?? null,
    isNew,
    accountSettings: {
      fastingHours: p?.fasting_hours ?? DEFAULT_PROTOCOL.fastingHours,
      protocolLabel: p?.protocol_label ?? DEFAULT_PROTOCOL.label,
      themePreference: p?.theme_preference ?? 'system',
    },
    guestFasts,
    accountHasActiveFast: !!active,
  };
}

export interface ImportResult {
  imported: number;
  skipped: number;
}

/**
 * Uploads guest fasts. Local data is deleted only after the upload succeeds; if it
 * fails, guest data stays and the caller offers a retry (brief §2b.5).
 */
export async function addGuestFasts(
  fasts: Fast[],
  keepActive: 'device' | 'account' | null,
): Promise<ImportResult> {
  const payload = fasts.map((f) => ({
    client_id: f.id,
    started_at: f.startedAt,
    ended_at: f.endedAt,
    target_hours: f.targetHours,
    start_timezone: f.startTimezone,
  }));
  const { data, error } = await supabase.rpc('import_guest_fasts', {
    p_fasts: payload,
    p_keep_active: keepActive,
  });
  if (error) throw new AuthFlowError(authMessage(error));
  await clearGuestFasts();
  const row = data[0];
  return { imported: (row?.imported ?? 0) + (row?.already_uploaded ?? 0), skipped: row?.skipped ?? 0 };
}

export async function discardGuestFasts(): Promise<void> {
  await clearGuestFasts();
}

/**
 * Adds the guest's habit streaks to the account. There's no choice screen for these:
 * the server keeps the account's running streak and adds the phone's history around
 * it. Safe to retry; the phone's copy is deleted only after it succeeds.
 */
async function addGuestHabits(): Promise<void> {
  const streaks = await readGuestHabits();
  if (streaks.length === 0) return;
  const { error } = await supabase.rpc('import_guest_habits', {
    p_streaks: streaks.map((s) => ({
      client_id: s.id,
      kind: s.kind,
      started_at: s.startedAt,
      ended_at: s.endedAt,
    })),
  });
  if (error) throw new AuthFlowError(authMessage(error));
  await clearGuestHabits();
}

/**
 * Switches the app to the account. A new account takes the guest's protocol and theme;
 * an existing one keeps its own (brief §2b.4–5).
 */
export async function finishSignIn(account: VerifiedAccount): Promise<void> {
  await addGuestHabits();
  const guestProtocol = useSettingsStore.getState().protocol;
  const guestTheme = usePreferencesStore.getState().themePreference;

  if (account.isNew) {
    await remoteSettingsRepository
      .updateSettings({
        fastingHours: guestProtocol.fastingHours,
        protocolLabel: guestProtocol.label,
        themePreference: guestTheme,
      })
      .catch(() => {});
  } else {
    useSettingsStore.getState().applySettings(account.accountSettings);
  }

  await clearGuestData();
  await useFastingStore.getState().reset();
  useHabitStore.getState().clear();
  queryClient.clear();
  useSessionStore.getState().enterAccount({
    userId: account.userId,
    username: account.username,
    avatarUrl: account.avatarUrl,
  });
  await Promise.all([
    useFastingStore.getState().refresh().catch(() => {}),
    useHabitStore.getState().refresh().catch(() => {}),
  ]);

  resumePendingAction();
}

/** After sign-in, continue what the guest was trying to do. */
export function resumePendingAction(): void {
  const action = usePendingAction.getState().action;
  usePendingAction.getState().set(null);
  router.dismissAll();
  switch (action?.kind) {
    case 'createChallenge':
      router.replace({ pathname: '/challenges', params: { create: '1' } });
      break;
    case 'joinWithCode':
      router.replace({ pathname: '/challenges', params: { join: action.code } });
      break;
    case 'joinLeaderboard':
      useReportsTab.getState().setTab('leaderboard');
      router.replace('/reports');
      break;
    case 'backup':
      router.replace('/profile');
      break;
    default:
      router.replace('/');
  }
}

/** Returns to an empty guest mode. The account's data stays in Supabase (brief §2b.6). */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
  await resetToGuest();
}

/** Clears everything from the signed-in session on this device. */
export async function resetToGuest(): Promise<void> {
  await useFastingStore.getState().reset();
  useHabitStore.getState().clear();
  await clearGuestData();
  queryClient.clear();
  usePendingAction.getState().set(null);
  useSettingsStore.setState({ protocol: DEFAULT_PROTOCOL });
  usePreferencesStore.getState().setThemePreference('system');
  useSessionStore.getState().enterGuest();
}
