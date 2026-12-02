import {
  Figtree_300Light,
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  useFonts,
} from '@expo-google-fonts/figtree';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useAuthBootstrap } from '@/features/auth/bootstrap';
import { useSessionStore } from '@/features/auth/sessionStore';
import { useReminderStore } from '@/features/fasting/reminderStore';
import { useHabitStore } from '@/features/habits/habitStore';
import { useFastingStore } from '@/features/fasting/fastingStore';
import { useSettingsStore } from '@/features/fasting/settingsStore';
import { UpdateSheet } from '@/features/updates/UpdateSheet';
import { useUpdateStore } from '@/features/updates/updateStore';
import { queryClient } from '@/lib/network';
import { usePreferencesStore } from '@/lib/theme/preferencesStore';
import { ThemeProvider, useTheme } from '@/lib/theme/ThemeProvider';
import { useHydrated } from '@/lib/useHydrated';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootStack() {
  const { scheme, colors } = useTheme();
  const updateSheetOpen = useUpdateStore((s) => s.sheetOpen);
  useAuthBootstrap();

  // Check GitHub for a newer APK on launch, at most every 6 hours (brief §7).
  useEffect(() => {
    void useUpdateStore.getState().autoCheck();
  }, []);

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.pondmist },
          animation: 'fade_from_bottom',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'none' }} />
        <Stack.Screen name="auth/sign-in" options={{ presentation: 'modal' }} />
        <Stack.Screen name="auth/merge" options={{ gestureEnabled: false }} />
      </Stack>
      {/* Mounted only while open: a sheet mounted hidden at launch can miss its present() and never show. */}
      {updateSheetOpen && <UpdateSheet />}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Figtree_300Light,
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
  });
  // Load saved theme, session, goal and active fast before the first frame, so the
  // app opens in the right colors with the timer already running.
  const hydrated = useHydrated([
    usePreferencesStore,
    useSessionStore,
    useSettingsStore,
    useFastingStore,
    useHabitStore,
    useReminderStore,
  ]);
  const ready = (fontsLoaded || !!fontError) && hydrated;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <BottomSheetModalProvider>
              <RootStack />
            </BottomSheetModalProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
