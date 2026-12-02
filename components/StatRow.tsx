import { View } from 'react-native';

import { useTheme } from '@/lib/theme/ThemeProvider';
import { Text } from './Text';

/** A row of headline figures: the number first, its name under it. */
export function StatRow({ stats }: { stats: { label: string; value: string }[] }) {
  const { colors, space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', marginTop: space.xl }}>
      {stats.map((s, i) => (
        <View
          key={s.label}
          accessible
          accessibilityLabel={`${s.label}: ${s.value}`}
          style={{
            flex: 1,
            paddingHorizontal: i === 0 ? 0 : space.md,
            borderLeftWidth: i === 0 ? 0 : 1,
            borderLeftColor: colors.divider,
            gap: space.xs,
          }}
        >
          <Text variant="figure" tabular numberOfLines={1} adjustsFontSizeToFit>
            {s.value}
          </Text>
          <Text variant="caption" tone="silt">
            {s.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
