import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { forwardRef, type ComponentRef } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/lib/theme/ThemeProvider';
import { MIN_TOUCH, fonts } from '@/lib/theme/tokens';
import { Text } from './Text';

interface TextFieldProps extends TextInputProps {
  label: string;
  /** Shown under the field; `error` takes priority and is announced. */
  hint?: string;
  error?: string | null;
  /** Use inside a Sheet so the sheet moves above the keyboard. */
  inSheet?: boolean;
}

export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(function TextField(
  { label, hint, error, style, inSheet, ...rest },
  ref,
) {
  const { colors, radius, space } = useTheme();
  // BottomSheetTextInput accepts the same props as TextInput.
  const Input = (inSheet ? BottomSheetTextInput : TextInput) as typeof TextInput;
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">{label}</Text>
      <Input
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor={colors.silt}
        selectionColor={colors.speculum}
        style={[
          {
            minHeight: MIN_TOUCH + 4,
            borderRadius: radius.md,
            borderWidth: 1.5,
            borderColor: error ? colors.danger : colors.divider,
            backgroundColor: colors.shell,
            color: colors.reed,
            paddingHorizontal: space.lg,
            fontFamily: fonts.regular,
            fontSize: 17,
          },
          style,
        ]}
        {...rest}
      />
      {(error || hint) && (
        <Text
          variant="caption"
          tone={error ? 'danger' : 'silt'}
          accessibilityLiveRegion={error ? 'polite' : 'none'}
        >
          {error || hint}
        </Text>
      )}
    </View>
  );
});
