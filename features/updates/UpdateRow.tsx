import { ActivityIndicator } from 'react-native';

import { ListRow } from '@/components/ListRow';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { useUpdateStore } from './updateStore';

/** "Check for updates" in Profile (brief §7, §9). */
export function UpdateRow() {
  const { colors } = useTheme();
  const phase = useUpdateStore((s) => s.phase);
  const release = useUpdateStore((s) => s.release);
  const check = useUpdateStore((s) => s.check);

  return (
    <ListRow
      title="Check for updates"
      detail={release ? `Version ${release.version} is available` : undefined}
      value={release ? 'View' : undefined}
      right={phase === 'checking' ? <ActivityIndicator color={colors.speculum} /> : undefined}
      onPress={() => {
        if (release) useUpdateStore.setState({ sheetOpen: true });
        else void check({ manual: true });
      }}
    />
  );
}
