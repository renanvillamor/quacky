import { View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Text } from '@/components/Text';
import { formatHoursShort, plural } from '@/lib/format';
import { useTheme } from '@/lib/theme/ThemeProvider';

export type LeaderboardMetric = 'longest_fast' | 'longest_streak' | 'current_streak';

export const METRICS = [
  { value: 'longest_fast', label: 'Longest fast' },
  { value: 'longest_streak', label: 'Longest streak' },
  { value: 'current_streak', label: 'Current streak' },
] as const satisfies readonly { value: LeaderboardMetric; label: string }[];

/** What each measure counts, shown where the measure is picked. */
export const METRIC_DETAILS: Record<LeaderboardMetric, string> = {
  longest_fast: 'The longest single fast',
  longest_streak: 'Most days in a row reaching the goal',
  current_streak: 'Days in a row up to today, whatever the period',
};

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatarUrl: string | null;
  value: number;
  isMe: boolean;
  /** The caller's own row, appended because they are not on this page. */
  pinned?: boolean;
}

export function formatMetric(metric: LeaderboardMetric, value: number): string {
  return metric === 'longest_fast' ? (value > 0 ? formatHoursShort(value) : '–') : plural(Math.round(value), 'day');
}

export function LeaderboardRow({ entry, metric, pinned }: { entry: LeaderboardEntry; metric: LeaderboardMetric; pinned?: boolean }) {
  const { colors, space } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${entry.isMe ? 'You, ' : ''}rank ${entry.rank}, ${entry.username}, ${formatMetric(metric, entry.value)}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        minHeight: 56,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
        backgroundColor: entry.isMe ? colors.speculumTint : 'transparent',
        borderTopWidth: pinned ? 1 : 0,
        borderTopColor: colors.divider,
      }}
    >
      <Text variant="label" tone="silt" tabular style={{ width: 32, textAlign: 'right' }}>
        {entry.rank}
      </Text>
      <Avatar username={entry.username} url={entry.avatarUrl} size={36} />
      <Text variant={entry.isMe ? 'bodyStrong' : 'body'} numberOfLines={1} style={{ flex: 1 }}>
        {entry.username}
        {entry.isMe ? ' (you)' : ''}
      </Text>
      <Text variant="bodyStrong" tabular>
        {formatMetric(metric, entry.value)}
      </Text>
    </View>
  );
}
