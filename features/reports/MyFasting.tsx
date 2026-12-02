import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { FilterChip } from '@/components/FilterChip';
import { StateView } from '@/components/StateView';
import { StatRow } from '@/components/StatRow';
import { Text } from '@/components/Text';
import { useSettingsStore } from '@/features/fasting/settingsStore';
import { useDataScope, useRepositories } from '@/lib/data';
import { deviceToday } from '@/lib/device';
import { formatHoursShort, plural } from '@/lib/format';
import { useIsOnline } from '@/lib/network';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { MIN_TOUCH } from '@/lib/theme/tokens';
import { DailyChart } from './DailyChart';
import { chartRange, formatRange, typicalGoal, type ChartPeriod } from './period';

const KINDS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
] as const;

/** Personal chart and stats (brief §8 "My fasting"). Guests: on-device; signed in: Postgres. */
export function MyFasting() {
  const { colors, space } = useTheme();
  const repos = useRepositories();
  const scope = useDataScope();
  const online = useIsOnline();
  const fallbackGoal = useSettingsStore((s) => s.protocol.fastingHours);

  const [kind, setKind] = useState<ChartPeriod>('week');
  const [offset, setOffset] = useState(0);
  const today = deviceToday();
  const range = chartRange(kind, today, offset);

  const query = useQuery({
    queryKey: ['myFasting', scope, kind, range.from, range.to],
    queryFn: async () => {
      const now = new Date();
      const [bars, stats] = await Promise.all([
        repos.fasting.getDailyBars(range, now),
        repos.fasting.getStats(range, today, now),
      ]);
      return { bars, stats };
    },
  });

  const remoteOffline = repos.fasting.kind === 'remote' && !online && !query.data;

  const navButton = (label: string, dir: -1 | 1, disabled: boolean) => (
    <Pressable
      onPress={() => setOffset((o) => o + dir)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={{
        width: MIN_TOUCH,
        height: MIN_TOUCH,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.3 : 1,
      }}
    >
      <Text variant="heading" tone="speculum">
        {dir < 0 ? '‹' : '›'}
      </Text>
    </Pressable>
  );

  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        <FilterChip
          title="Show fasts by"
          options={KINDS}
          value={kind}
          onChange={(k) => {
            setKind(k);
            setOffset(0);
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm }}>
        {navButton(`Previous ${kind}`, -1, false)}
        <Text variant="bodyStrong" accessibilityRole="header">
          {formatRange(kind, range)}
        </Text>
        {navButton(`Next ${kind}`, 1, offset >= 0)}
      </View>

      {remoteOffline ? (
        <StateView kind="offline" compact />
      ) : query.isPending ? (
        <StateView kind="loading" compact />
      ) : query.isError ? (
        <StateView kind="error" compact action={{ label: 'Try again', onPress: () => void query.refetch() }} />
      ) : (
        <>
          {query.data.bars.every((b) => b.status === 'empty') ? (
            <View style={{ backgroundColor: colors.shell, borderRadius: 14, marginTop: space.md }}>
              <StateView
                kind="empty"
                compact
                title={offset === 0 ? `No fasts this ${kind} yet` : `No fasts this ${kind}`}
                message={offset === 0 ? 'Start a fast on the Fast tab and it shows up here.' : undefined}
              />
            </View>
          ) : (
            <DailyChart
              bars={query.data.bars}
              kind={kind}
              goalHours={typicalGoal(query.data.bars.map((b) => b.targetHours), fallbackGoal)}
            />
          )}
          <StatRow
            stats={[
              { label: 'Current streak', value: plural(query.data.stats.currentStreak, 'day') },
              { label: `Longest streak this ${kind}`, value: plural(query.data.stats.longestStreak, 'day') },
              {
                label: `Longest fast this ${kind}`,
                value: query.data.stats.longestFastHours > 0 ? formatHoursShort(query.data.stats.longestFastHours) : '–',
              },
            ]}
          />
        </>
      )}
    </View>
  );
}
