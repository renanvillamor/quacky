import { Pressable, View } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { formatSpan } from '@/lib/format';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { HABITS, type HabitKind } from './catalog';
import { formatCounter } from './streaks';

interface HabitTileProps {
  kind: HabitKind;
  /** Length of the running streak. */
  currentMs: number;
  /** Longest finished streak; 0 if there's none yet. */
  pastBestMs: number;
  /** Opens the habit sheet, where the timer is reset (or tracking stopped). */
  onPress: () => void;
}

/**
 * A habit on the dashboard: a live timer since the last slip. The tile and its Reset
 * button both open the habit sheet; the reset itself happens there, so a stray tap
 * on the dashboard can't wipe a streak.
 */
export function HabitTile({ kind, currentMs, pastBestMs, onPress }: HabitTileProps) {
  const { colors, radius, space } = useTheme();
  const { label, noun } = HABITS[kind];

  const caption =
    pastBestMs === 0
      ? 'No slips yet'
      : currentMs > pastBestMs
        ? 'Your best yet'
        : `Best ${formatSpan(pastBestMs)}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: free for ${formatSpan(currentMs)}. ${caption}.`}
      accessibilityHint="Opens the habit, where you can reset the timer"
      style={({ pressed }) => ({
        flex: 1,
        backgroundColor: colors.shell,
        borderRadius: radius.md,
        padding: space.lg,
        gap: space.md,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ gap: 2 }}>
        <Text variant="label" numberOfLines={1}>
          {label}
        </Text>
        <Text variant="figure" tabular numberOfLines={1} adjustsFontSizeToFit>
          {formatCounter(currentMs)}
        </Text>
        <Text variant="caption" tone={caption === 'Your best yet' ? 'speculum' : 'silt'} numberOfLines={1}>
          {caption}
        </Text>
      </View>
      <Button label="Reset" variant="secondary" onPress={onPress} accessibilityHint={`Use this after having ${noun}`} />
    </Pressable>
  );
}

/** Shown when no habit is tracked yet: opens the habit picker. */
export function AddHabitTile({ onPress }: { onPress: () => void }) {
  const { colors, radius, space } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Track a habit"
      style={({ pressed }) => ({
        flex: 1,
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderStyle: 'dashed',
        borderColor: colors.divider,
        padding: space.lg,
        justifyContent: 'center',
        alignItems: 'flex-start',
        gap: space.xs,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text variant="bodyStrong" tone="speculum">
        + Track a habit
      </Text>
      <Text tone="silt">Cutting out softdrinks, alcohol or sweets? See how long you’ve gone without.</Text>
    </Pressable>
  );
}
