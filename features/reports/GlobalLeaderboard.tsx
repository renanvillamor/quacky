import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { FilterChip, FilterRow } from '@/components/FilterChip';
import { StateView } from '@/components/StateView';
import { Text } from '@/components/Text';
import { requireAccount } from '@/features/auth/requireAccount';
import { useIsGuest } from '@/features/auth/sessionStore';
import { useDataScope } from '@/lib/data';
import { deviceTimeZone } from '@/lib/device';
import { useIsOnline } from '@/lib/network';
import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { LeaderboardRow, METRIC_DETAILS, METRICS, type LeaderboardEntry, type LeaderboardMetric } from './LeaderboardRows';

const PAGE = 50;
const PERIODS = [
  { value: 'weekly', label: 'This week' },
  { value: 'monthly', label: 'This month' },
  { value: 'all_time', label: 'All time' },
] as const;
type LeaderboardPeriod = (typeof PERIODS)[number]['value'];

const METRIC_OPTIONS = METRICS.map((m) => ({ ...m, detail: METRIC_DETAILS[m.value] }));

/** Global leaderboard (brief §8). Guests can view it but never appear on it. */
export function GlobalLeaderboard() {
  const { colors, radius, space } = useTheme();
  const isGuest = useIsGuest();
  const online = useIsOnline();
  const scope = useDataScope();
  const [period, setPeriod] = useState<LeaderboardPeriod>('weekly');
  const [metric, setMetric] = useState<LeaderboardMetric>('longest_fast');

  const query = useInfiniteQuery({
    queryKey: ['globalLeaderboard', scope, period, metric],
    enabled: isSupabaseConfigured,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const { data, error } = await supabase.rpc('get_global_leaderboard', {
        p_period: period,
        p_metric: metric,
        p_timezone: deviceTimeZone(),
        p_limit: PAGE,
        p_offset: pageParam,
      });
      if (error) throw error;
      return data.map(
        (r): LeaderboardEntry => ({
          rank: Number(r.rank),
          userId: r.user_id,
          username: r.username,
          avatarUrl: r.avatar_url,
          value: r.value,
          isMe: r.is_me,
          pinned: r.pinned,
        }),
      );
    },
    getNextPageParam: (last, pages) =>
      last.filter((e) => !e.pinned).length >= PAGE ? pages.length * PAGE : undefined,
  });

  // Page rows make the list. The server appends the caller's row (pinned) to any page
  // they aren't on; show it once at the bottom unless they appear in a loaded page.
  const pages = query.data?.pages ?? [];
  const list = pages.flatMap((p) => p.filter((e) => !e.pinned));
  const lastPinned = pages.length ? (pages[pages.length - 1]!.find((e) => e.pinned) ?? null) : null;
  const pinned = lastPinned && !list.some((e) => e.isMe) ? lastPinned : null;

  let body: React.ReactNode;
  if (!isSupabaseConfigured) {
    body = <StateView kind="empty" compact title="Leaderboard isn’t set up yet" message="Add your Supabase details to .env to see it." />;
  } else if (!online && !query.data) {
    body = <StateView kind="offline" compact />;
  } else if (query.isPending) {
    body = <StateView kind="loading" compact />;
  } else if (query.isError) {
    body = <StateView kind="error" compact action={{ label: 'Try again', onPress: () => void query.refetch() }} />;
  } else if (list.length === 0 && !pinned) {
    body = <StateView kind="empty" compact title="No one has finished a fast yet" message="Complete a fast to be the first on the board." />;
  } else {
    body = (
      <>
        {list.length === 0 ? (
          <StateView kind="empty" compact title="No one else is on the board yet" />
        ) : (
          list.map((e) => <LeaderboardRow key={e.userId} entry={e} metric={metric} />)
        )}
        {query.hasNextPage && (
          <Button
            label="Show more"
            variant="quiet"
            loading={query.isFetchingNextPage}
            onPress={() => void query.fetchNextPage()}
          />
        )}
        {pinned && <LeaderboardRow entry={pinned} metric={metric} pinned />}
      </>
    );
  }

  return (
    <View style={{ gap: space.md }}>
      <FilterRow>
        <FilterChip title="Period" options={PERIODS} value={period} onChange={setPeriod} />
        <FilterChip title="Rank by" options={METRIC_OPTIONS} value={metric} onChange={setMetric} />
      </FilterRow>
      <View style={{ backgroundColor: colors.shell, borderRadius: radius.md, overflow: 'hidden' }}>
        {body}
        {isGuest && (
          <View style={{ padding: space.lg, gap: space.sm, borderTopWidth: 1, borderTopColor: colors.divider }}>
            <Text variant="bodyStrong">Sign in to join the leaderboard</Text>
            <Text tone="silt">Guests can look, but only people with an account are ranked.</Text>
            <Button label="Sign in" variant="secondary" onPress={() => requireAccount({ kind: 'joinLeaderboard' })} />
          </View>
        )}
      </View>
    </View>
  );
}
