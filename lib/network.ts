import NetInfo, { useNetInfo } from '@react-native-community/netinfo';
import { onlineManager, QueryClient } from '@tanstack/react-query';

// React Query pauses requests while offline and resumes when the connection returns.
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(state.isConnected !== false && state.isInternetReachable !== false)),
);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 30_000,
      // Work offline from cache; screens show the offline message themselves.
      networkMode: 'offlineFirst',
    },
    mutations: { networkMode: 'always' },
  },
});

/** False only when the device is known to be offline (unknown counts as online). */
export function useIsOnline(): boolean {
  const { isConnected, isInternetReachable } = useNetInfo();
  return isConnected !== false && isInternetReachable !== false;
}

export async function isOnlineNow(): Promise<boolean> {
  const s = await NetInfo.fetch();
  return s.isConnected !== false && s.isInternetReachable !== false;
}
