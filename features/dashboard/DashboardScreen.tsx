import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { FastSummarySheet } from '@/features/fasting/components/FastSummarySheet';
import { useFastingStore } from '@/features/fasting/fastingStore';
import { HABIT_KINDS, type HabitKind } from '@/features/habits/catalog';
import { AddHabitSheet } from '@/features/habits/AddHabitSheet';
import { useHabitStore } from '@/features/habits/habitStore';
import { HabitSheet } from '@/features/habits/HabitSheet';
import { AddHabitTile, HabitTile } from '@/features/habits/HabitTile';
import { bestStreakMs, runningStreak, trackedKinds } from '@/features/habits/streaks';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { FastTile } from './FastTile';

/** Today at a glance: the fast (the big tile) and habit timers. */
export function DashboardScreen() {
  const { space } = useTheme();
  const now = useNow(1000);

  const lastSummary = useFastingStore((s) => s.lastSummary);
  const dismissSummary = useFastingStore((s) => s.dismissSummary);
  const refreshFast = useFastingStore((s) => s.refresh);
  const streaks = useHabitStore((s) => s.streaks);
  const refreshHabits = useHabitStore((s) => s.refresh);

  const [openHabit, setOpenHabit] = useState<HabitKind | null>(null);
  const [adding, setAdding] = useState(false);

  // Pick up changes made elsewhere (another phone, after reinstall).
  useEffect(() => {
    refreshFast().catch(() => {});
    refreshHabits().catch((e) => {
      if (__DEV__) console.warn('Couldn’t load habits', e);
    });
  }, [refreshFast, refreshHabits]);

  const kinds = trackedKinds(streaks);
  const finished = streaks.filter((s) => s.endedAt !== null);
  // Tiles in rows of two, with a full-width "Track a habit" button below.
  const rows: HabitKind[][] = [];
  for (let i = 0; i < kinds.length; i += 2) rows.push(kinds.slice(i, i + 2));
  const canAdd = kinds.length < HABIT_KINDS.length;

  return (
    <Screen>
      <FastTile now={now} />

      <Text variant="heading" accessibilityRole="header" style={{ marginTop: space.xl, marginBottom: space.md }}>
        Habits
      </Text>
      {kinds.length === 0 ? (
        <AddHabitTile onPress={() => setAdding(true)} />
      ) : (
        <View style={{ gap: space.md }}>
          {rows.map((row) => (
            <View key={row.join()} style={{ flexDirection: 'row', gap: space.md }}>
              {row.map((cell) => {
                const running = runningStreak(streaks, cell);
                return (
                  <HabitTile
                    key={cell}
                    kind={cell}
                    currentMs={running ? now.getTime() - Date.parse(running.startedAt) : 0}
                    pastBestMs={bestStreakMs(finished, cell, now)}
                    onPress={() => setOpenHabit(cell)}
                  />
                );
              })}
              {row.length === 1 && <View style={{ flex: 1 }} />}
            </View>
          ))}
          {canAdd && <Button label="+ Track a habit" variant="secondary" onPress={() => setAdding(true)} />}
        </View>
      )}

      <HabitSheet kind={openHabit} now={now} onClose={() => setOpenHabit(null)} />
      {/* Mounted on demand: a sheet mounted hidden inside the scroll view never presents. */}
      {adding && <AddHabitSheet visible onClose={() => setAdding(false)} />}
      <FastSummarySheet summary={lastSummary} onClose={dismissSummary} />
    </Screen>
  );
}
