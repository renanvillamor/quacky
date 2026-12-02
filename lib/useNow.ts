import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** The current time, updated every `intervalMs` and immediately when the app returns. */
export function useNow(intervalMs = 1000, enabled = true): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!enabled) return;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setNow(new Date()));
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [intervalMs, enabled]);

  return now;
}
