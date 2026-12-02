import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { Database } from './database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

/** False while .env still holds the placeholders from .env.example. */
export const isSupabaseConfigured =
  /^https:\/\/.+\.supabase\.co$/.test(url) && !url.includes('your-project-ref') && anonKey.length > 20;

/**
 * supabase-js renews the sign-in token by the phone's clock. When that clock is wrong
 * (a phone set by hand, an emulator), it keeps sending a token the server already
 * calls expired. On that answer, renew the token once and retry the request.
 */
const fetchWithTokenRetry: typeof fetch = async (input, init) => {
  const res = await fetch(input, init);
  if (res.status !== 401) return res;
  const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (href.includes('/auth/v1/')) return res; // never loop on the token endpoint itself
  const body: { code?: string; message?: string } | null = await res
    .clone()
    .json()
    .catch(() => null);
  if (body?.code !== 'PGRST303' && !/jwt expired/i.test(body?.message ?? '')) return res;
  const { data } = await supabase.auth.refreshSession();
  const token = data.session?.access_token;
  if (!token) return res;
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers });
};

export const supabase = createClient<Database>(url || 'https://placeholder.supabase.co', anonKey || 'placeholder', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: { fetch: fetchWithTokenRetry },
});

// Refresh tokens only while the app is in the foreground (brief §2b.3).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
