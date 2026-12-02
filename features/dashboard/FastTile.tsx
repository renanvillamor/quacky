import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { ProgressRing } from '@/features/fasting/components/ProgressRing';
import { useFastingStore } from '@/features/fasting/fastingStore';
import { FastingGoalSheet } from '@/features/fasting/FastingGoalSheet';
import { formatProtocol } from '@/features/fasting/protocol';
import { useSettingsStore } from '@/features/fasting/settingsStore';
import { ActiveFastExistsError } from '@/lib/data';
import { errorMessage } from '@/lib/errors';
import { formatClock, formatSpan, formatTime, formatWhen } from '@/lib/format';
import { useTheme } from '@/lib/theme/ThemeProvider';

interface FastTileProps {
  now: Date;
}

/** Ring size; small enough that habit tiles share the first screen. */
const RING = 128;

/** The dashboard's main tile: the fasting ring, timer and Start/End (brief §4). */
export function FastTile({ now }: FastTileProps) {
  const { colors, radius, space } = useTheme();
  const queryClient = useQueryClient();

  const activeFast = useFastingStore((s) => s.activeFast);
  const start = useFastingStore((s) => s.start);
  const end = useFastingStore((s) => s.end);
  const refresh = useFastingStore((s) => s.refresh);
  const protocol = useSettingsStore((s) => s.protocol);
  const [busy, setBusy] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);

  const elapsedMs = activeFast ? now.getTime() - Date.parse(activeFast.startedAt) : 0;
  const goalMs = (activeFast?.targetHours ?? protocol.fastingHours) * 3_600_000;
  const reached = !!activeFast && elapsedMs >= goalMs;
  const endsAt = activeFast ? new Date(Date.parse(activeFast.startedAt) + goalMs) : null;

  const onStart = async () => {
    setBusy(true);
    try {
      await start();
    } catch (e) {
      if (e instanceof ActiveFastExistsError) await refresh().catch(() => {});
      else Alert.alert('Couldn’t start your fast', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const doEnd = async () => {
    setBusy(true);
    try {
      await end();
      await queryClient.invalidateQueries();
    } catch (e) {
      Alert.alert('Couldn’t end your fast', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const onEnd = () => {
    if (reached) return void doEnd();
    Alert.alert(
      'End your fast early?',
      `You're ${formatSpan(goalMs - elapsedMs)} away from your goal.`,
      [
        { text: 'Keep fasting', style: 'cancel' },
        { text: 'End fast', style: 'destructive', onPress: () => void doEnd() },
      ],
      { cancelable: true },
    );
  };

  return (
    <View
      style={{
        backgroundColor: colors.shell,
        borderRadius: radius.lg,
        padding: space.lg,
        paddingTop: space.md,
        gap: space.md,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="bodyStrong" accessibilityRole="header">
          Fasting
        </Text>
        {activeFast ? (
          <Text variant="label" tone="silt">
            {activeFast.targetHours}h goal
          </Text>
        ) : (
          <Pressable
            onPress={() => setGoalOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={`Goal ${formatProtocol(protocol)}. Change goal`}
            hitSlop={8}
            style={({ pressed }) => ({
              minHeight: 32,
              justifyContent: 'center',
              paddingHorizontal: space.md,
              borderRadius: radius.pill,
              backgroundColor: colors.speculumTint,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text variant="label" tone="speculum">
              Goal {formatProtocol(protocol)}
            </Text>
          </Pressable>
        )}
      </View>

      {/* Compact: the ring on the left, the numbers beside it, so habits fit below. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <ProgressRing progress={activeFast ? elapsedMs / goalMs : 0} size={RING} reached={reached} />
        <View style={{ flex: 1, gap: 2 }}>
          {activeFast ? (
            <>
              <Text
                variant="timer"
                tabular
                adjustsFontSizeToFit
                numberOfLines={1}
                style={{ fontSize: 38, lineHeight: 44 }}
                accessibilityLabel={`Fasting for ${formatSpan(elapsedMs)}`}
              >
                {formatClock(elapsedMs)}
              </Text>
              <Text tone={reached ? 'speculum' : 'silt'} variant="label">
                {reached
                  ? elapsedMs - goalMs >= 60_000
                    ? `Goal reached, ${formatSpan(elapsedMs - goalMs)} extra`
                    : 'Goal reached'
                  : `${formatSpan(goalMs - elapsedMs)} to go`}
              </Text>
              {endsAt && (
                <Text variant="caption" tone="silt" style={{ marginTop: space.xs }}>
                  {reached ? `Reached at ${formatTime(endsAt)}` : `Goal ${formatWhen(endsAt, now)}`}
                  {'\n'}Started {formatWhen(new Date(activeFast.startedAt), now).replace(/^today at /, 'at ')}
                </Text>
              )}
            </>
          ) : (
            <>
              <Text variant="timer" style={{ fontSize: 38, lineHeight: 44 }} adjustsFontSizeToFit numberOfLines={1}>
                {formatProtocol(protocol)}
              </Text>
              <Text tone="silt" variant="label">
                Ready when you are
              </Text>
            </>
          )}
        </View>
      </View>

      <Button
        label={activeFast ? 'End fast' : 'Start fast'}
        variant={activeFast && !reached ? 'secondary' : 'primary'}
        loading={busy}
        onPress={activeFast ? onEnd : onStart}
      />

      {goalOpen && <FastingGoalSheet visible onClose={() => setGoalOpen(false)} />}
    </View>
  );
}
