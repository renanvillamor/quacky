import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { BrandDuck } from '@/components/BrandDuck';
import { ListGroup } from '@/components/ListRow';
import { StateView } from '@/components/StateView';
import { Text } from '@/components/Text';
import { requireAccount } from '@/features/auth/requireAccount';
import { useIsGuest } from '@/features/auth/sessionStore';
import { useIsOnline } from '@/lib/network';
import { supabase } from '@/lib/supabase/client';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { ChallengeRow } from './ChallengeCard';
import { JoinChallengeSheet } from './JoinChallengeSheet';
import { NewChallengeSheet } from './NewChallengeSheet';
import { challengeErrorMessage, challengeGoal, stageOf, useMyChallenges, type Challenge } from './queries';

export function ChallengesScreen() {
  const isGuest = useIsGuest();
  // ?create=1 or ?join=<code> opens a sheet: used to carry on after a guest signs in.
  const { create, join } = useLocalSearchParams<{ create?: string; join?: string }>();
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState<{ code?: string } | null>(null);

  useEffect(() => {
    if (isGuest || (!create && !join)) return;
    if (create) setCreating(true);
    if (join) setJoining({ code: join });
    router.setParams({ create: undefined, join: undefined });
  }, [create, join, isGuest]);

  const openJoin = () => setJoining({});

  return (
    <>
      {isGuest ? (
        <GuestChallenges onJoin={openJoin} />
      ) : (
        <MyChallenges onCreate={() => setCreating(true)} onJoin={openJoin} />
      )}
      {creating && <NewChallengeSheet visible onClose={() => setCreating(false)} />}
      {joining && <JoinChallengeSheet visible initialCode={joining.code} onClose={() => setJoining(null)} />}
    </>
  );
}

function Shell({ children, onRefresh, refreshing }: { children: React.ReactNode; onRefresh?: () => void; refreshing?: boolean }) {
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.pondmist }}
      contentContainerStyle={{ paddingTop: insets.top + space.xl, paddingHorizontal: space.xl, paddingBottom: space.xxl }}
      refreshControl={
        onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} colors={[colors.speculum]} progressBackgroundColor={colors.shell} /> : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

/** Guests see what challenges are and a way in (brief §6). */
function GuestChallenges({ onJoin }: { onJoin: () => void }) {
  const { colors, space } = useTheme();
  return (
    <Shell>
      <View style={{ alignItems: 'flex-start', gap: space.md }}>
        <BrandDuck size={48} />
        <Text variant="heading">Fast together</Text>
        <Text>
          Start a challenge with friends: everyone fasts toward the same goal between the same dates, and a shared board
          shows streaks and longest fasts.
        </Text>
        <Button
          label="Sign in to start a challenge"
          size="large"
          style={{ alignSelf: 'stretch', marginTop: space.md }}
          onPress={() => requireAccount({ kind: 'createChallenge' })}
        />
        <Button
          label="I have an invite code"
          variant="quiet"
          style={{ alignSelf: 'stretch' }}
          onPress={onJoin}
        />
      </View>
    </Shell>
  );
}

function MyChallenges({ onCreate, onJoin }: { onCreate: () => void; onJoin: () => void }) {
  const { space } = useTheme();
  const online = useIsOnline();
  const query = useMyChallenges();
  const queryClient = useQueryClient();

  const respond = useMutation({
    mutationFn: async ({ id, accept }: { id: string; accept: boolean }) => {
      const { error } = await supabase.rpc('respond_to_invite', { p_challenge: id, p_accept: accept });
      if (error) throw error;
      return { id, accept };
    },
    onSuccess: async ({ id, accept }) => {
      await queryClient.invalidateQueries({ queryKey: ['challenges'] });
      if (accept) router.push({ pathname: '/challenges/[id]', params: { id } });
    },
    onError: (e) => Alert.alert('Couldn’t answer the invite', challengeErrorMessage(e)),
  });

  const actions = (
    <View style={{ flexDirection: 'row', gap: space.sm, marginBottom: space.xl }}>
      <Button label="Create challenge" style={{ flex: 1 }} onPress={onCreate} />
      <Button label="Join with code" variant="secondary" style={{ flex: 1 }} onPress={onJoin} />
    </View>
  );

  if (!online && !query.data) {
    return (
      <Shell>
        {actions}
        <StateView kind="offline" />
      </Shell>
    );
  }
  if (query.isPending) {
    return (
      <Shell>
        {actions}
        <StateView kind="loading" />
      </Shell>
    );
  }
  if (query.isError) {
    return (
      <Shell onRefresh={() => void query.refetch()}>
        {actions}
        <StateView kind="error" action={{ label: 'Try again', onPress: () => void query.refetch() }} />
      </Shell>
    );
  }

  const all = query.data;
  const invites = all.filter((c) => c.myStatus === 'invited' && stageOf(c) !== 'finished');
  const joined = all.filter((c) => c.myStatus === 'joined');
  const groups: [string, Challenge[]][] = [
    ['Active', joined.filter((c) => stageOf(c) === 'active')],
    ['Upcoming', joined.filter((c) => stageOf(c) === 'upcoming')],
    ['Finished', joined.filter((c) => stageOf(c) === 'finished')],
  ];

  return (
    <Shell onRefresh={() => void query.refetch()} refreshing={query.isRefetching}>
      {actions}

      {invites.length > 0 && (
        <ListGroup title="Invites">
          {invites.map((c) => (
            <View key={c.id} style={{ padding: 16, gap: space.sm }}>
              <Text variant="bodyStrong">{c.name}</Text>
              <Text variant="caption" tone="silt">
                {c.invitedBy ? `${c.invitedBy} invited you. ` : ''}Goal {challengeGoal(c)}.
              </Text>
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button
                  label="Accept"
                  style={{ flex: 1 }}
                  loading={respond.isPending && respond.variables?.id === c.id && respond.variables.accept}
                  onPress={() => respond.mutate({ id: c.id, accept: true })}
                />
                <Button
                  label="Decline"
                  variant="secondary"
                  style={{ flex: 1 }}
                  onPress={() => respond.mutate({ id: c.id, accept: false })}
                />
              </View>
            </View>
          ))}
        </ListGroup>
      )}

      {groups.map(([title, list]) =>
        list.length > 0 ? (
          <ListGroup key={title} title={title}>
            {list.map((c) => (
              <ChallengeRow key={c.id} challenge={c} />
            ))}
          </ListGroup>
        ) : null,
      )}

      {all.length === 0 && (
        <StateView
          kind="empty"
          title="No challenges yet"
          message="Create one and invite friends, or join with a code someone shared."
        />
      )}
    </Shell>
  );
}
