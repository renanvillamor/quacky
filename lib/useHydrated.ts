import { useEffect, useState } from 'react';

interface Persisted {
  persist: { hasHydrated: () => boolean; onFinishHydration: (fn: () => void) => () => void };
}

/** True once every given persisted zustand store has loaded from AsyncStorage. */
export function useHydrated(stores: Persisted[]): boolean {
  const check = () => stores.every((s) => s.persist.hasHydrated());
  const [ready, setReady] = useState(check);

  useEffect(() => {
    if (ready) return;
    const unsubs = stores.map((s) => s.persist.onFinishHydration(() => setReady(check())));
    setReady(check());
    return () => unsubs.forEach((u) => u());
    // Stores are module singletons; the list never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return ready;
}
