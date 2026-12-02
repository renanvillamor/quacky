import { Alert } from 'react-native';

import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { errorMessage } from '@/lib/errors';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { ProtocolPicker } from './components/ProtocolPicker';
import { useFastingStore } from './fastingStore';
import { useSettingsStore } from './settingsStore';

/** Change the fasting goal. Picking a preset (or using custom hours) saves and closes. */
export function FastingGoalSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { space } = useTheme();
  const protocol = useSettingsStore((s) => s.protocol);
  const setProtocol = useSettingsStore((s) => s.setProtocol);
  const hasActiveFast = useFastingStore((s) => !!s.activeFast);

  return (
    <Sheet visible={visible} onClose={onClose} title="Fasting goal">
      <Text tone="silt" style={{ marginTop: -space.md, marginBottom: space.lg }}>
        {hasActiveFast
          ? 'Your current fast keeps its goal. A new goal applies from your next fast.'
          : 'Each fast keeps the goal it started with, so changing it never rewrites past results.'}
      </Text>
      <ProtocolPicker
        inSheet
        value={protocol}
        onChange={async (p) => {
          try {
            await setProtocol(p);
            onClose();
          } catch (e) {
            Alert.alert('Couldn’t save your goal', errorMessage(e));
          }
        }}
      />
    </Sheet>
  );
}
