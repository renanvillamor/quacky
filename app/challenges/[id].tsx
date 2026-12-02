import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { ListGroup } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { FilterChip, FilterRow } from '@/components/FilterChip';
import { StateView } from '@/components/StateView';
import { Text } from '@/components/Text';
import { InviteSheet } from '@/features/challenges/InviteSheet';
import {
  challengeGoal,
  challengeStatusText,
  stageOf,
  useChallengeLeaderboard,
  useMyChallenges,
  useParticipants,
} from '@/features/challenges/queries';
import { LeaderboardRow, METRICS, type LeaderboardMetric } from '@/features/reports/LeaderboardRows';
import { formatLocalDate } from '@/lib/format';
import { useIsOnline } from '@/lib/network';
import { useTheme } from '@/lib/theme/ThemeProvider';

const long = (d: string) => formatLocalDate(d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** Challenge detail (brief §6): details, participants, leaderboard, invites. */
export default function ChallengeScreen() {
  const { colors, radius, space } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const online = useIsOnline();
  const mine = useMyChallenges();
  const participants = useParticipants(id);
  const [metric, setMetric] = useState<LeaderboardMetric>('current_streak');
  const board = useChallengeLeaderboard(id, metric);
  const [inviting, setInviting] = useState(false);

  const challenge = mine.data?.find((c) => c.id === id);

  if (!online && !mine.data) return <Screen title="Challenge" back><StateView kind="offline" /></Screen>;
  if (mine.isPending) return <Screen title="Challenge" back><StateView kind="loading" /></Screen>;
  if (mine.isError) {
    return (
      <Screen title="Challenge" back>
        <StateView kind="error" action={{ label: 'Try again', onPress: () => void mine.refetch() }} />
      </Screen>
    );
  }
  if (!challenge) {
    return (
      <Screen title="Challenge" back>
        <StateView kind="empty" title="This challenge isn’t available" message="You may have declined the invite, or it was removed." />
      </Screen>
    );
  }

  const stage = stageOf(challenge);
  const canInvite = challenge.myStatus === 'joined' && stage !== 'finished';

  const share = () =>
    Share.share({
      message: `Join my fasting challenge “${challenge.name}” on Quacky (goal ${challengeGoal(challenge)}, ${long(challenge.startDate)} to ${long(challenge.endDate)}). Open Challenges, tap Join with code, and enter ${challenge.inviteCode}.`,
    }).catch(() => {});

  return (
    <Screen title={challenge.name} back>
      <View style={{ gap: space.xs, marginBottom: space.xl }}>
        <Text>
          Goal <Text variant="bodyStrong">{challengeGoal(challenge)}</Text> for everyone
        </Text>
        <Text tone="silt">
          {long(challenge.startDate)} to {long(challenge.endDate)}
        </Text>
        <Text variant="label" tone={stage === 'finished' ? 'silt' : 'speculum'}>
          {stage === 'finished' ? 'Finished. Final standings below.' : challengeStatusText(challenge)}
        </Text>
      </View>

      {canInvite && challenge.inviteCode && (
        <View style={{ backgroundColor: colors.shell, borderRadius: radius.md, padding: space.lg, gap: space.md, marginBottom: space.xl }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text tone="silt">Invite code</Text>
            <Text variant="heading" tabular style={{ letterSpacing: 3 }} selectable>
              {challenge.inviteCode}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button label="Share code" style={{ flex: 1 }} onPress={share} />
            <Button label="Invite by username" variant="secondary" style={{ flex: 1 }} onPress={() => setInviting(true)} />
          </View>
        </View>
      )}

      <Text variant="heading" accessibilityRole="header" style={{ marginBottom: space.md }}>
        {stage === 'finished' ? 'Final standings' : 'Leaderboard'}
      </Text>
      <FilterRow>
        <FilterChip title="Rank by" options={METRICS} value={metric} onChange={setMetric} />
      </FilterRow>
      <View style={{ backgroundColor: colors.shell, borderRadius: radius.md, overflow: 'hidden', marginTop: space.md, marginBottom: space.xl }}>
        {board.isPending ? (
          <StateView kind="loading" compact />
        ) : board.isError ? (
          <StateView kind="error" compact action={{ label: 'Try again', onPress: () => void board.refetch() }} />
        ) : board.data.length === 0 ? (
          <StateView kind="empty" compact title="No one has joined yet" />
        ) : (
          board.data.map((e) => <LeaderboardRow key={e.userId} entry={e} metric={metric} />)
        )}
      </View>
      <Text variant="caption" tone="silt" style={{ marginTop: -space.md, marginBottom: space.xl }}>
        Fasts count when they start between the challenge dates, measured against the challenge goal. Ties go to the longer
        streak, then the longest fast, then whoever joined first.
      </Text>

      {participants.data && participants.data.length > 0 && (
        <ListGroup title="People">
          {participants.data.map((p) => (
            <View key={p.userId} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingHorizontal: space.lg }}>
              <Avatar username={p.username} url={p.avatarUrl} size={32} />
              <Text style={{ flex: 1 }} numberOfLines={1}>
                {p.username}
              </Text>
              {p.status === 'invited' && (
                <Text variant="caption" tone="silt">
                  Invited
                </Text>
              )}
            </View>
          ))}
        </ListGroup>
      )}

      {/* Mounted on demand: a sheet mounted hidden inside the scroll view never presents. */}
      {canInvite && inviting && (
        <InviteSheet
          challengeId={challenge.id}
          visible
          onClose={() => setInviting(false)}
          participants={participants.data ?? []}
        />
      )}
    </Screen>
  );
}
