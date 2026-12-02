import * as Application from 'expo-application';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { ListGroup, ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Text } from '@/components/Text';
import { signOut } from '@/features/auth/actions';
import { requireAccount } from '@/features/auth/requireAccount';
import { useSessionStore } from '@/features/auth/sessionStore';
import { FastingGoalSheet } from '@/features/fasting/FastingGoalSheet';
import { formatProtocol } from '@/features/fasting/protocol';
import { REMINDER_KINDS, REMINDER_LABELS } from '@/features/fasting/reminders';
import { useReminderStore } from '@/features/fasting/reminderStore';
import { RemindersSheet } from '@/features/fasting/RemindersSheet';
import { useSettingsStore } from '@/features/fasting/settingsStore';
import { UpdateRow } from '@/features/updates/UpdateRow';
import { errorMessage } from '@/lib/errors';
import { usePreferencesStore } from '@/lib/theme/preferencesStore';
import { useTheme } from '@/lib/theme/ThemeProvider';
import type { ThemePreference } from '@/lib/theme/tokens';
import { pickAvatar, uploadAvatar } from './avatar';
import { setTheme } from './theme';

const THEMES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

export function ProfileScreen() {
  const { colors, radius, space } = useTheme();
  const mode = useSessionStore((s) => s.mode);
  const username = useSessionStore((s) => s.username);
  const avatarUrl = useSessionStore((s) => s.avatarUrl);
  const userId = useSessionStore((s) => s.userId);
  const protocol = useSettingsStore((s) => s.protocol);
  const reminders = useReminderStore((s) => s.enabled);
  const onReminders = REMINDER_KINDS.filter((k) => reminders[k]).map((k) => REMINDER_LABELS[k].title);
  const reminderSummary = onReminders.length === 0 ? 'Off' : onReminders.join(', ');
  const theme = usePreferencesStore((s) => s.themePreference);
  const [uploading, setUploading] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);

  const changePhoto = async () => {
    if (!userId) return;
    try {
      const image = await pickAvatar();
      if (!image) return;
      setUploading(true);
      useSessionStore.getState().setProfile({ avatarUrl: await uploadAvatar(userId, image) });
    } catch (e) {
      Alert.alert('Couldn’t upload your photo', errorMessage(e));
    } finally {
      setUploading(false);
    }
  };

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'Your fasts stay in your account and come back when you sign in again. This phone goes back to an empty guest mode.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);

  return (
    <Screen>
      {mode === 'signedIn' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, marginBottom: space.xxl }}>
          <Pressable
            onPress={changePhoto}
            disabled={uploading}
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
            style={{ opacity: uploading ? 0.5 : 1 }}
          >
            <Avatar username={username} url={avatarUrl} size={64} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text variant="heading">{username ?? 'No username yet'}</Text>
            <Text variant="caption" tone="silt">
              {uploading ? 'Uploading photo…' : 'Tap your photo to change it'}
            </Text>
          </View>
        </View>
      ) : (
        <View
          style={{
            backgroundColor: colors.speculumTint,
            borderRadius: radius.lg,
            padding: space.xl,
            gap: space.sm,
            marginBottom: space.xxl,
          }}
        >
          <Text variant="heading">Guest</Text>
          <Text>
            Your fasts are saved only on this phone. They’ll be lost if you uninstall Quacky or change phones.
          </Text>
          <Button
            label="Sign in to back up your data"
            onPress={() => requireAccount({ kind: 'backup' })}
            style={{ marginTop: space.sm }}
          />
        </View>
      )}

      <ListGroup title="Fasting">
        <ListRow
          title="Fasting goal"
          detail={`${protocol.fastingHours} hours per fast`}
          value={formatProtocol(protocol)}
          onPress={() => setGoalOpen(true)}
        />
        <ListRow
          title="Reminders"
          detail={reminderSummary}
          onPress={() => setRemindersOpen(true)}
          accessibilityHint="Choose when to be notified during a fast"
        />
      </ListGroup>

      <ListGroup title="Appearance">
        <View style={{ padding: space.lg }}>
          <SegmentedControl
            accessibilityLabel="Theme"
            options={THEMES}
            value={theme}
            onChange={(v) => void setTheme(v)}
          />
        </View>
      </ListGroup>

      <ListGroup title="App">
        <ListRow
          title="Version"
          value={`${Application.nativeApplicationVersion ?? '–'} (${Application.nativeBuildVersion ?? '–'})`}
        />
        <UpdateRow />
      </ListGroup>

      {mode === 'signedIn' && <Button label="Sign out" variant="quiet" onPress={confirmSignOut} />}

      {goalOpen && <FastingGoalSheet visible onClose={() => setGoalOpen(false)} />}
      {remindersOpen && <RemindersSheet visible onClose={() => setRemindersOpen(false)} />}
    </Screen>
  );
}
