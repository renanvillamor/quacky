import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { BrandDuck } from '@/components/BrandDuck';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { ProtocolPicker } from '@/features/fasting/components/ProtocolPicker';
import { DEFAULT_PROTOCOL, formatProtocol, type Protocol } from '@/features/fasting/protocol';
import { useSettingsStore } from '@/features/fasting/settingsStore';
import { useTheme } from '@/lib/theme/ThemeProvider';

/** The only first-launch step: pick a protocol, or skip with 16:8 (brief §2a). */
export default function OnboardingScreen() {
  const { colors, space } = useTheme();
  const setProtocol = useSettingsStore((s) => s.setProtocol);
  const finishOnboarding = useSettingsStore((s) => s.finishOnboarding);
  const [choice, setChoice] = useState<Protocol>(useSettingsStore.getState().protocol);

  const done = async (p: Protocol) => {
    await setProtocol(p).catch(() => {});
    finishOnboarding();
    router.replace('/');
  };

  return (
    <Screen
      footer={
        <View style={{ padding: space.xl, gap: space.sm, backgroundColor: colors.pondmist }}>
          <Button label={`Start with ${formatProtocol(choice)}`} size="large" onPress={() => void done(choice)} />
          <Button label="Skip for now" variant="quiet" onPress={() => void done(DEFAULT_PROTOCOL)} />
        </View>
      }
    >
      <BrandDuck size={56} />
      <Text variant="title" accessibilityRole="header" style={{ marginTop: space.lg }}>
        How long do you want to fast?
      </Text>
      <Text tone="silt" style={{ marginTop: space.sm, marginBottom: space.xl }}>
        Pick a rhythm to start with. You can change it any time in Profile. Skipping uses 16:8.
      </Text>
      <ProtocolPicker value={choice} onChange={setChoice} />
    </Screen>
  );
}
