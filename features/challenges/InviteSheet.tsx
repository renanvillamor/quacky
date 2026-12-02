import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Sheet } from '@/components/Sheet';
import { StateView } from '@/components/StateView';
import { Text } from '@/components/Text';
import { TextField } from '@/components/TextField';
import { supabase } from '@/lib/supabase/client';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { MIN_TOUCH } from '@/lib/theme/tokens';
import { challengeErrorMessage, challengeKeys, type Participant } from './queries';

interface InviteSheetProps {
  challengeId: string;
  visible: boolean;
  onClose: () => void;
  participants: Participant[];
}

/** Search usernames by prefix and send in-app invites (brief §6). */
export function InviteSheet({ challengeId, visible, onClose, participants }: InviteSheetProps) {
  const { colors, space } = useTheme();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [sending, setSending] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setTerm(text.trim().toLowerCase()), 250);
    return () => clearTimeout(t);
  }, [text]);

  const results = useQuery({
    queryKey: ['searchUsernames', term],
    enabled: visible && term.length >= 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('search_usernames', { p_query: term, p_limit: 20 });
      if (error) throw error;
      return data;
    },
  });

  const statusOf = (id: string) => participants.find((p) => p.userId === id)?.status;

  const invite = async (id: string, username: string) => {
    setSending(id);
    const { error } = await supabase.rpc('invite_to_challenge', { p_challenge: challengeId, p_user: id });
    setSending(null);
    if (error) return Alert.alert(`Couldn’t invite ${username}`, challengeErrorMessage(error));
    await queryClient.invalidateQueries({ queryKey: challengeKeys.participants(challengeId) });
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Invite by username">
      <TextField
        inSheet
        label="Username"
        value={text}
        onChangeText={setText}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Start typing a username"
      />
      <View style={{ marginTop: space.md, minHeight: 120 }}>
        {term.length === 0 ? (
          <Text tone="silt">Invited people see the challenge in their Challenges tab and can accept or decline.</Text>
        ) : results.isPending ? (
          <StateView kind="loading" compact />
        ) : results.isError ? (
          <StateView kind="error" compact message={challengeErrorMessage(results.error)} />
        ) : results.data.length === 0 ? (
          <StateView kind="empty" compact title={`No one called “${term}…”`} />
        ) : (
          results.data.map((u) => {
            const status = statusOf(u.id);
            const disabled = !!status || sending === u.id;
            return (
              <Pressable
                key={u.id}
                onPress={() => invite(u.id, u.username)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={status ? `${u.username}, ${status}` : `Invite ${u.username}`}
                android_ripple={{ color: colors.speculumTint }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH + 8 }}
              >
                <Avatar username={u.username} url={u.avatar_url} size={36} />
                <Text style={{ flex: 1 }} numberOfLines={1}>
                  {u.username}
                </Text>
                <Text variant="label" tone={status ? 'silt' : 'speculum'}>
                  {sending === u.id ? 'Inviting…' : status === 'joined' ? 'Joined' : status === 'invited' ? 'Invited' : 'Invite'}
                </Text>
              </Pressable>
            );
          })
        )}
      </View>
    </Sheet>
  );
}
