import { useSessionStore } from '@/features/auth/sessionStore';
import { remoteSettingsRepository } from '@/lib/data/remote';
import { usePreferencesStore } from '@/lib/theme/preferencesStore';
import type { ThemePreference } from '@/lib/theme/tokens';

/**
 * Applies the theme immediately and saves it on the device. Signed-in users also
 * save it to their profile (brief §9); if that fails offline, the device copy wins.
 */
export async function setTheme(pref: ThemePreference): Promise<void> {
  usePreferencesStore.getState().setThemePreference(pref);
  if (useSessionStore.getState().mode === 'signedIn') {
    await remoteSettingsRepository.updateSettings({ themePreference: pref }).catch(() => {});
  }
}
