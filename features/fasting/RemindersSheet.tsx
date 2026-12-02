import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Linking, Switch, View } from 'react-native';

import { Button } from '@/components/Button';
import { ListGroup, ListRow } from '@/components/ListRow';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { useFastingStore } from './fastingStore';
import { ensureNotificationPermission } from './notifications';
import { REMINDER_KINDS, REMINDER_LABELS, type ReminderKind } from './reminders';
import { useReminderStore } from './reminderStore';

type Permission = 'granted' | 'askable' | 'blocked' | null;

/** Profile > Fasting > Reminders: which fasting notifications this phone shows. */
export function RemindersSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, radius, space } = useTheme();
  const enabled = useReminderStore((s) => s.enabled);
  const setEnabled = useReminderStore((s) => s.setEnabled);
  const hasActiveFast = useFastingStore((s) => !!s.activeFast);
  const [permission, setPermission] = useState<Permission>(null);

  // Check now, and again when coming back from Android settings.
  useEffect(() => {
    let live = true;
    const check = () =>
      void Notifications.getPermissionsAsync().then((p) => {
        if (live) setPermission(p.granted ? 'granted' : p.canAskAgain ? 'askable' : 'blocked');
      });
    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => {
      live = false;
      sub.remove();
    };
  }, []);

  const toggle = async (kind: ReminderKind, on: boolean) => {
    setEnabled(kind, on);
    if (on && permission !== 'granted') {
      const answer = await ensureNotificationPermission();
      useFastingStore.getState().setNotificationPermission(answer);
      setPermission(answer === 'granted' ? 'granted' : 'blocked');
    }
    // The running fast picks up the change straight away.
    await useFastingStore.getState().rescheduleReminders();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Reminders">
      <Text tone="silt" style={{ marginTop: -space.md, marginBottom: space.lg }}>
        {hasActiveFast
          ? 'Choose when Quacky should nudge you during a fast. Changes apply to your current fast too.'
          : 'Choose when Quacky should nudge you during a fast.'}
      </Text>

      {permission === 'blocked' && (
        <View
          style={{
            backgroundColor: colors.dangerTint,
            borderRadius: radius.md,
            padding: space.lg,
            gap: space.sm,
            marginBottom: space.lg,
          }}
        >
          <Text variant="bodyStrong">Notifications are off for Quacky</Text>
          <Text>Reminders can’t appear until you allow notifications in Android settings.</Text>
          <Button label="Open Android settings" variant="secondary" onPress={() => void Linking.openSettings()} />
        </View>
      )}

      <View>
        <ListGroup>
          {REMINDER_KINDS.map((kind) => (
            <ListRow
              key={kind}
              title={REMINDER_LABELS[kind].title}
              detail={REMINDER_LABELS[kind].detail}
              onPress={() => void toggle(kind, !enabled[kind])}
              right={
                <Switch
                  value={enabled[kind]}
                  onValueChange={(on) => void toggle(kind, on)}
                  accessibilityLabel={REMINDER_LABELS[kind].title}
                  trackColor={{ false: colors.divider, true: colors.speculum }}
                />
              }
            />
          ))}
        </ListGroup>
      </View>
    </Sheet>
  );
}
