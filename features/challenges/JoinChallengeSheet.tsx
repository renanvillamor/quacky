import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { requireAccount } from '@/features/auth/requireAccount';
import { useIsGuest } from '@/features/auth/sessionStore';
import { supabase } from '@/lib/supabase/client';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { challengeErrorMessage } from './queries';

/** Codes use letters and digits without look-alikes; dashes and spaces are ignored. */
const normalize = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

interface JoinChallengeSheetProps {
  visible: boolean;
  onClose: () => void;
  /** A code saved through sign-in: joined straight away. */
  initialCode?: string;
}

/** "Join with code" (brief §6). A guest's code is kept through sign-in, then used. */
export function JoinChallengeSheet({ visible, onClose, initialCode }: JoinChallengeSheetProps) {
  const { space } = useTheme();
  const queryClient = useQueryClient();
  const isGuest = useIsGuest();
  const [code, setCode] = useState(normalize(initialCode ?? ''));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const autoJoined = useRef(false);

  const join = async (value = code) => {
    if (value.length !== 8) return setError('Codes are 8 characters.');
    if (isGuest) {
      // Close first: the sheet sits above every screen, sign-in included.
      onClose();
      requireAccount({ kind: 'joinWithCode', code: value });
      return;
    }
    setBusy(true);
    setError(null);
    const { data, error: rpcError } = await supabase.rpc('join_challenge_by_code', { p_code: value });
    setBusy(false);
    if (rpcError) return setError(challengeErrorMessage(rpcError));
    await queryClient.invalidateQueries({ queryKey: ['challenges'] });
    onClose();
    router.push({ pathname: '/challenges/[id]', params: { id: data } });
  };

  useEffect(() => {
    if (!isGuest && initialCode && !autoJoined.current) {
      autoJoined.current = true;
      void join(normalize(initialCode));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGuest, initialCode]);

  return (
    <Sheet visible={visible} onClose={onClose} title="Join with code" dismissible={!busy}>
      <Text tone="silt" style={{ marginTop: -space.md, marginBottom: space.lg }}>
        Type the 8-character code someone shared with you.
      </Text>
      <TextField
        inSheet
        label="Invite code"
        value={code}
        onChangeText={(t) => {
          setCode(normalize(t));
          setError(null);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="ABCD2345"
        error={error}
        style={{ letterSpacing: 4, fontSize: 22 }}
      />
      <Button
        label={isGuest ? 'Sign in and join' : 'Join challenge'}
        size="large"
        loading={busy}
        onPress={() => void join()}
        style={{ marginTop: space.xl }}
      />
    </Sheet>
  );
}
