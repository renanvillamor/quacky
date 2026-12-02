import { useEffect } from 'react';

import { useFastingStore } from '@/features/fasting/fastingStore';
import { useSettingsStore } from '@/features/fasting/settingsStore';
import { remoteSettingsRepository } from '@/lib/data/remote';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import { resetToGuest } from './actions';
import { useSessionStore } from './sessionStore';

/**
 * On launch: keep a signed-in session (it persists across restarts), refresh the
 * profile and active fast in the background, and fall back to guest mode if the
 * session was revoked.
 */
export function useAuthBootstrap() {
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;

    (async () => {
      const { mode } = useSessionStore.getState();
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (mode !== 'signedIn') {
        // A sign-in that was abandoned midway (app closed before the guest-data step):
        // drop it so guest screens never run with someone's token.
        if (data.session) await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        return;
      }
      if (!data.session) {
        await resetToGuest();
        return;
      }
      // Offline is fine: the cached profile and active fast are already showing.
      remoteSettingsRepository
        .getSettings()
        .then((s) => useSettingsStore.getState().applySettings(s))
        .catch(() => {});
      supabase
        .rpc('get_my_profile')
        .then(({ data: p }) => {
          if (p?.[0]) useSessionStore.getState().setProfile({ username: p[0].username, avatarUrl: p[0].avatar_url });
        })
        .then(undefined, () => {});
      useFastingStore.getState().refresh().catch(() => {});
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      // Session ended elsewhere (revoked, refresh token expired).
      if (event === 'SIGNED_OUT' && useSessionStore.getState().mode === 'signedIn') {
        void resetToGuest();
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);
}
