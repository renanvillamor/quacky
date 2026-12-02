import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { BrandDuck } from '@/components/BrandDuck';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { useDataScope, useRepositories } from '@/lib/data';
import { deviceToday } from '@/lib/device';
import { formatClock, formatSpan, plural } from '@/lib/format';
import { periodRange } from '@/lib/metrics';
import { useTheme } from '@/lib/theme/ThemeProvider';
import type { FastSummary } from '../fastingStore';

/** Shown after ending a fast: duration, goal hit or missed, current streak (brief §4). */
export function FastSummarySheet({ summary, onClose }: { summary: FastSummary | null; onClose: () => void }) {
  const { colors, space } = useTheme();
  const repos = useRepositories();
  const scope = useDataScope();

  const streak = useQuery({
    queryKey: ['currentStreak', scope, summary?.fast.id],
    enabled: !!summary,
    queryFn: async () => {
      const today = deviceToday();
      const stats = await repos.fasting.getStats(periodRange('weekly', today), today, new Date());
      return stats.currentStreak;
    },
  });

  if (!summary) return null;
  const goalMs = summary.fast.targetHours * 3_600_000;
  const durationMs = summary.hours * 3_600_000;

  return (
    <Sheet visible onClose={onClose}>
      <View style={{ alignItems: 'center', gap: space.sm, marginBottom: space.xl }}>
        {summary.hitGoal && <BrandDuck size={56} />}
        <Text variant="heading" accessibilityRole="header">
          {summary.hitGoal ? 'Goal reached' : 'Fast ended'}
        </Text>
        <Text variant="timer" tabular style={{ fontSize: 44, lineHeight: 52 }}>
          {formatClock(durationMs)}
        </Text>
        <Text tone="silt" style={{ textAlign: 'center' }}>
          {summary.hitGoal
            ? `You fasted past your ${summary.fast.targetHours}-hour goal${durationMs - goalMs >= 60_000 ? ` by ${formatSpan(durationMs - goalMs)}` : ''}.`
            : `${formatSpan(goalMs - durationMs)} short of your ${summary.fast.targetHours}-hour goal.`}
        </Text>
      </View>

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingVertical: space.lg,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: colors.divider,
          marginBottom: space.xl,
        }}
      >
        <Text tone="silt">Current streak</Text>
        <Text variant="figure">
          {streak.isPending ? '…' : streak.isError ? 'Unavailable' : plural(streak.data ?? 0, 'day')}
        </Text>
      </View>

      <Button label="Done" onPress={onClose} size="large" />
    </Sheet>
  );
}
