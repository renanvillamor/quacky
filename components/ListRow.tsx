import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/lib/theme/ThemeProvider';
import { MIN_TOUCH } from '@/lib/theme/tokens';
import { Text } from './Text';

interface ListRowProps {
  title: string;
  detail?: string;
  /** Right-aligned value, e.g. the current setting. */
  value?: string;
  onPress?: () => void;
  right?: ReactNode;
  accessibilityHint?: string;
}

/** A settings row. Tappable rows get a ripple and a 56dp height. */
export function ListRow({ title, detail, value, onPress, right, accessibilityHint }: ListRowProps) {
  const { colors, space } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={accessibilityHint}
      android_ripple={onPress ? { color: colors.speculumTint } : undefined}
      style={{
        minHeight: MIN_TOUCH + 8,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: space.lg,
        paddingVertical: space.md,
        gap: space.md,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        {detail && (
          <Text variant="caption" tone="silt">
            {detail}
          </Text>
        )}
      </View>
      {value && <Text tone={onPress ? 'speculum' : 'silt'}>{value}</Text>}
      {right}
    </Pressable>
  );
}

/** Groups rows on a raised surface with hairlines between them. */
export function ListGroup({ children, title }: { children: ReactNode; title?: string }) {
  const { colors, radius, space } = useTheme();
  const items = (Array.isArray(children) ? children : [children]).filter(Boolean);
  return (
    <View style={{ gap: space.sm, marginBottom: space.xl }}>
      {title && (
        <Text variant="label" tone="silt" accessibilityRole="header" style={{ marginLeft: space.xs }}>
          {title}
        </Text>
      )}
      <View style={{ backgroundColor: colors.shell, borderRadius: radius.md, overflow: 'hidden' }}>
        {items.map((child, i) => (
          <View key={i} style={i > 0 ? { borderTopWidth: 1, borderTopColor: colors.divider } : undefined}>
            {child}
          </View>
        ))}
      </View>
    </View>
  );
}
