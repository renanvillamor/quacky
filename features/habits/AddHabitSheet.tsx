import { useState } from 'react';
import { Alert, View } from 'react-native';

import { ListGroup, ListRow } from '@/components/ListRow';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { errorMessage } from '@/lib/errors';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { HABIT_KINDS, HABITS, type HabitKind } from './catalog';
import { useHabitStore } from './habitStore';
import { trackedKinds } from './streaks';

/** Pick a habit to start tracking. Its timer starts now. */
export function AddHabitSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { space } = useTheme();
  const streaks = useHabitStore((s) => s.streaks);
  const start = useHabitStore((s) => s.start);
  const [busy, setBusy] = useState<HabitKind | null>(null);

  const tracked = new Set(trackedKinds(streaks));
  const available = HABIT_KINDS.filter((k) => !tracked.has(k));

  const pick = async (kind: HabitKind) => {
    setBusy(kind);
    try {
      await start(kind);
      onClose();
    } catch (e) {
      Alert.alert('Couldn’t start tracking', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Track a habit" dismissible={!busy}>
      <Text tone="silt" style={{ marginTop: -space.md, marginBottom: space.lg }}>
        The timer starts now. If you slip, reset it and start again.
      </Text>
      {available.length === 0 ? (
        <Text>You’re tracking every habit already.</Text>
      ) : (
        <View>
          <ListGroup>
            {available.map((kind) => (
              <ListRow
                key={kind}
                title={HABITS[kind].label}
                detail={busy === kind ? 'Starting…' : HABITS[kind].examples}
                onPress={() => !busy && void pick(kind)}
              />
            ))}
          </ListGroup>
        </View>
      )}
    </Sheet>
  );
}
