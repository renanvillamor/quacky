import { Pressable, View } from 'react-native';

import { formatLocalDate } from '@/lib/format';
import { addDays, type LocalDate } from '@/lib/metrics';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { MIN_TOUCH } from '@/lib/theme/tokens';
import { Text } from './Text';

interface DateStepperProps {
  label: string;
  value: LocalDate;
  onChange: (d: LocalDate) => void;
  min?: LocalDate;
}

/** Steps a calendar date one day at a time; 48dp buttons, announced changes. */
export function DateStepper({ label, value, onChange, min }: DateStepperProps) {
  const { colors, radius, space } = useTheme();
  const canBack = !min || value > min;

  const btn = (dir: -1 | 1, enabled: boolean) => (
    <Pressable
      onPress={() => onChange(addDays(value, dir))}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${dir < 0 ? 'one day earlier' : 'one day later'}`}
      android_ripple={{ color: colors.speculumTint, borderless: true }}
      style={{ width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', opacity: enabled ? 1 : 0.3 }}
    >
      <Text variant="heading" tone="speculum">
        {dir < 0 ? '‹' : '›'}
      </Text>
    </Pressable>
  );

  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">{label}</Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.shell,
          borderRadius: radius.md,
          borderWidth: 1.5,
          borderColor: colors.divider,
        }}
      >
        {btn(-1, canBack)}
        <Text
          variant="bodyStrong"
          style={{ flex: 1, textAlign: 'center' }}
          accessibilityLiveRegion="polite"
        >
          {formatLocalDate(value, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
        </Text>
        {btn(1, true)}
      </View>
    </View>
  );
}
