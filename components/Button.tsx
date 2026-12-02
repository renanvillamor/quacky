import { ActivityIndicator, Pressable, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/lib/theme/ThemeProvider';
import { MIN_TOUCH } from '@/lib/theme/tokens';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'quiet';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  /** The large thumb-height button used for the screen's main action. */
  size?: 'regular' | 'large';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'regular',
  disabled,
  loading,
  style,
  accessibilityHint,
}: ButtonProps) {
  const { colors, radius, space } = useTheme();
  const inactive = disabled || loading;

  const bg =
    variant === 'primary' ? colors.speculum : variant === 'secondary' ? colors.speculumTint : 'transparent';
  const fg = variant === 'primary' ? 'onSpeculum' : 'speculum';

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      android_ripple={{ color: colors.speculumTint, borderless: false }}
      style={({ pressed }) => [
        {
          minHeight: size === 'large' ? 56 : MIN_TOUCH,
          paddingHorizontal: space.xl,
          paddingVertical: space.md,
          borderRadius: size === 'large' ? radius.lg : radius.md,
          backgroundColor: bg,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        {loading && <ActivityIndicator size="small" color={colors[fg]} />}
        <Text variant={size === 'large' ? 'bodyStrong' : 'label'} tone={fg}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
