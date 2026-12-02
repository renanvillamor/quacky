import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/Text';
import { formatLocalDate, plural } from '@/lib/format';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { MIN_TOUCH } from '@/lib/theme/tokens';
import { challengeGoal, challengeStatusText, type Challenge } from './queries';

const short = (d: string) => formatLocalDate(d, { day: 'numeric', month: 'short' });

export function ChallengeRow({ challenge }: { challenge: Challenge }) {
  const { colors, space } = useTheme();
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/challenges/[id]', params: { id: challenge.id } })}
      accessibilityRole="button"
      android_ripple={{ color: colors.speculumTint }}
      style={{ minHeight: MIN_TOUCH + 16, paddingHorizontal: space.lg, paddingVertical: space.md, gap: 2 }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
        <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
          {challenge.name}
        </Text>
        <Text variant="label" tone="speculum">
          {challengeGoal(challenge)}
        </Text>
      </View>
      <Text variant="caption" tone="silt">
        {short(challenge.startDate)} to {short(challenge.endDate)}, {plural(challenge.participantCount, 'person', 'people')}.{' '}
        {challengeStatusText(challenge)}
      </Text>
    </Pressable>
  );
}
