import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Text } from '@/components/Text';
import { requireAccount } from '@/features/auth/requireAccount';
import { useIsGuest } from '@/features/auth/sessionStore';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { GlobalLeaderboard } from './GlobalLeaderboard';
import { HabitSlips } from './HabitSlips';
import { MyFasting } from './MyFasting';
import { REPORT_TABS, useReportsTab } from './reportsTabStore';

/** Reports: one report at a time (fasting, habit slips, leaderboard), each with its own filters. */
export function ReportsScreen() {
  const { space } = useTheme();
  const isGuest = useIsGuest();
  const tab = useReportsTab((s) => s.tab);
  const setTab = useReportsTab((s) => s.setTab);

  return (
    <Screen>
      <View style={{ marginBottom: space.xl }}>
        <SegmentedControl accessibilityLabel="Report" options={REPORT_TABS} value={tab} onChange={setTab} />
      </View>

      {tab === 'fasting' && (
        <>
          {isGuest && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.md }}>
              <Text variant="caption" tone="silt" style={{ flex: 1 }}>
                These fasts are saved only on this phone.
              </Text>
              <Button label="Sign in to back up" variant="quiet" onPress={() => requireAccount({ kind: 'backup' })} />
            </View>
          )}
          <MyFasting />
        </>
      )}
      {tab === 'habits' && <HabitSlips />}
      {tab === 'leaderboard' && <GlobalLeaderboard />}
    </Screen>
  );
}
