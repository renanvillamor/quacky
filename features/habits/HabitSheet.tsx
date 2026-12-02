import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { errorMessage } from '@/lib/errors';
import { formatSpan, formatWhen, plural } from '@/lib/format';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { HABITS, type HabitKind } from './catalog';
import { useHabitStore } from './habitStore';
import { bestStreakMs, formatCounter, runningStreak, slipCount } from './streaks';

interface HabitSheetProps {
  kind: HabitKind | null;
  now: Date;
  onClose: () => void;
}

/** One habit: the running timer, best streak, reset after a slip, stop tracking. */
export function HabitSheet({ kind, now, onClose }: HabitSheetProps) {
  const { colors, space } = useTheme();
  const streaks = useHabitStore((s) => s.streaks);
  const reset = useHabitStore((s) => s.reset);
  const stop = useHabitStore((s) => s.stop);
  const [busy, setBusy] = useState<'reset' | 'stop' | null>(null);

  const running = kind ? runningStreak(streaks, kind) : null;
  if (!kind || !running) return null;
  const info = HABITS[kind];
  const currentMs = now.getTime() - Date.parse(running.startedAt);
  const bestMs = bestStreakMs(streaks, kind, now);
  const slips = slipCount(streaks, kind);

  const run = async (what: 'reset' | 'stop') => {
    setBusy(what);
    try {
      if (what === 'reset') await reset(kind);
      else {
        await stop(kind);
        onClose();
      }
    } catch (e) {
      Alert.alert(what === 'reset' ? 'Couldn’t reset the timer' : 'Couldn’t stop tracking', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const confirmStop = () =>
    Alert.alert(
      `Stop tracking ${info.label.toLowerCase()}?`,
      'The timer goes away. Your past streaks are kept if you track it again later.',
      [
        { text: 'Keep tracking', style: 'cancel' },
        { text: 'Stop tracking', style: 'destructive', onPress: () => void run('stop') },
      ],
      { cancelable: true },
    );

  return (
    <Sheet visible onClose={onClose} title={info.label} dismissible={!busy}>
      <Text tone="silt" style={{ marginTop: -space.md, marginBottom: space.xl }}>
        {info.examples}
      </Text>

      <View style={{ alignItems: 'center', gap: space.xs, marginBottom: space.xl }}>
        <Text variant="timer" tabular adjustsFontSizeToFit numberOfLines={1} style={{ fontSize: 44, lineHeight: 52 }}>
          {formatCounter(currentMs)}
        </Text>
        <Text tone="silt">Free since {formatWhen(new Date(running.startedAt), now)}</Text>
      </View>

      <View
        style={{
          flexDirection: 'row',
          paddingVertical: space.lg,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: colors.divider,
          marginBottom: space.xl,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="caption" tone="silt">
            Best streak
          </Text>
          <Text variant="figure">{formatSpan(bestMs)}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="caption" tone="silt">
            Resets
          </Text>
          <Text variant="figure">{slips === 0 ? 'None yet' : plural(slips, 'time')}</Text>
        </View>
      </View>

      <Text style={{ marginBottom: space.md }}>
        Had {info.noun}? Reset the timer and start again. Your best streak is kept.
      </Text>
      <Button label="Reset timer" size="large" loading={busy === 'reset'} disabled={!!busy} onPress={() => void run('reset')} />
      <Button
        label="Stop tracking"
        variant="quiet"
        loading={busy === 'stop'}
        disabled={!!busy}
        onPress={confirmStop}
        style={{ marginTop: space.sm }}
      />
    </Sheet>
  );
}
