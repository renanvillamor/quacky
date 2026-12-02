import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import {
  addGuestFasts,
  discardGuestFasts,
  finishSignIn,
  type ImportResult,
} from '@/features/auth/actions';
import { useAuthFlow } from '@/features/auth/flowStore';
import { formatSpan, plural } from '@/lib/format';
import { supabase } from '@/lib/supabase/client';
import { useTheme } from '@/lib/theme/ThemeProvider';

type Phase = { kind: 'choose' } | { kind: 'working' } | { kind: 'done'; result: ImportResult } | { kind: 'failed'; message: string };

/**
 * "You have N fasts saved on this phone. Add them to your account, or discard them?"
 * (brief §2b.5). Guest data is only deleted after a successful upload.
 */
export default function MergeScreen() {
  const { colors, space } = useTheme();
  const account = useAuthFlow((s) => s.account);
  const [phase, setPhase] = useState<Phase>({ kind: 'choose' });

  const cancel = () =>
    Alert.alert('Stop signing in?', 'Your fasts stay on this phone and you keep using Quacky as a guest.', [
      { text: 'Keep going', style: 'cancel' },
      {
        text: 'Stop',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          useAuthFlow.getState().setAccount(null);
          router.dismissAll();
        },
      },
    ]);

  // The hardware back button asks before abandoning the sign-in.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase.kind !== 'working') cancel();
      return true;
    });
    return () => sub.remove();
  }, [phase.kind]);

  if (!account) {
    router.replace('/auth/sign-in');
    return null;
  }

  const fasts = account.guestFasts;
  const deviceActive = fasts.find((f) => f.endedAt === null);
  const bothActive = !!deviceActive && account.accountHasActiveFast;

  const chooseActive = (): Promise<'device' | 'account' | null> =>
    new Promise((resolve) =>
      Alert.alert(
        'Two fasts are running',
        `This phone has a fast running for ${formatSpan(Date.now() - Date.parse(deviceActive!.startedAt))}, and your account has one too. Which one should continue? The other is deleted.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
          { text: 'Keep the account’s', onPress: () => resolve('account') },
          { text: 'Keep this phone’s', onPress: () => resolve('device') },
        ],
        { cancelable: true, onDismiss: () => resolve(null) },
      ),
    );

  const add = async () => {
    let keep: 'device' | 'account' | null = null;
    if (bothActive) {
      keep = await chooseActive();
      if (!keep) return;
    }
    setPhase({ kind: 'working' });
    try {
      const result = await addGuestFasts(fasts, keep);
      setPhase({ kind: 'done', result });
    } catch (e) {
      setPhase({ kind: 'failed', message: e instanceof Error ? e.message : 'The upload didn’t finish.' });
    }
  };

  const finish = async () => {
    try {
      await finishSignIn(account);
    } catch (e) {
      setPhase({ kind: 'choose' });
      Alert.alert('Couldn’t finish signing in', e instanceof Error ? e.message : 'Try again.');
    }
  };

  const discard = () =>
    Alert.alert(`Discard ${plural(fasts.length, 'fast')}?`, 'They’ll be deleted from this phone. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: async () => {
          setPhase({ kind: 'working' });
          await discardGuestFasts();
          await finish();
        },
      },
    ]);

  const footer = (
    <View style={{ padding: space.xl, gap: space.sm, backgroundColor: colors.pondmist }}>
      {phase.kind === 'done' ? (
        <Button label="Continue" size="large" onPress={() => void finish()} />
      ) : (
        <>
          <Button
            label={phase.kind === 'failed' ? 'Try again' : 'Add to my account'}
            size="large"
            loading={phase.kind === 'working'}
            onPress={add}
          />
          <Button label="Discard them" variant="quiet" disabled={phase.kind === 'working'} onPress={discard} />
        </>
      )}
    </View>
  );

  return (
    <Screen title={phase.kind === 'done' ? 'Your fasts are saved' : 'Fasts on this phone'} footer={footer}>
      {phase.kind === 'done' ? (
        <Text>
          {`Added ${plural(phase.result.imported, 'fast')} to your account.`}
          {phase.result.skipped > 0 &&
            ` ${plural(phase.result.skipped, 'fast was', 'fasts were')} skipped because ${phase.result.skipped === 1 ? 'it overlaps' : 'they overlap'} fasts already in your account.`}
        </Text>
      ) : (
        <>
          <Text>
            You have {plural(fasts.length, 'fast')} saved on this phone. Add them to your account, or discard them?
          </Text>
          <Text tone="silt" style={{ marginTop: space.md }}>
            {account.isNew
              ? 'Your goal and theme come with you.'
              : 'Your account keeps its own goal and theme. Fasts that overlap ones already in your account are skipped.'}
          </Text>
          {phase.kind === 'failed' && (
            <Text tone="danger" accessibilityLiveRegion="polite" style={{ marginTop: space.lg }}>
              {phase.message} Your fasts are still on this phone.
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}
