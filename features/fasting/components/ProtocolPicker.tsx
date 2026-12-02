import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { MIN_TOUCH, fonts } from '@/lib/theme/tokens';
import {
  EXTENDED_FAST_HOURS,
  PRESETS,
  formatProtocol,
  parseCustomHours,
  protocolFor,
  type Protocol,
} from '../protocol';

interface ProtocolPickerProps {
  value: Protocol;
  onChange: (p: Protocol) => void;
  /** Inside a bottom sheet: the custom-hours field keeps the sheet above the keyboard. */
  inSheet?: boolean;
}

/** Asks before accepting a goal of 24 hours or more (brief §3). Never blocks. */
export function confirmExtendedFast(hours: number): Promise<boolean> {
  if (hours < EXTENDED_FAST_HOURS) return Promise.resolve(true);
  return new Promise((resolve) =>
    Alert.alert(
      `Set a ${formatProtocol(protocolFor(hours))} goal?`,
      'Fasts of 24 hours or more are a big step. If you have a health condition or take medication, talk to a doctor before extended fasting.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: `Set ${hours} hours`, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

/** Presets plus a custom number of hours (any whole number from 1, no upper limit). */
export function ProtocolPicker({ value, onChange, inSheet }: ProtocolPickerProps) {
  const { colors, radius, space } = useTheme();
  const Input = inSheet ? BottomSheetTextInput : TextInput;
  const [customOpen, setCustomOpen] = useState(value.label === 'custom');
  const [customText, setCustomText] = useState(value.label === 'custom' ? String(value.fastingHours) : '');
  const customHours = parseCustomHours(customText);

  const choose = async (p: Protocol) => {
    if (await confirmExtendedFast(p.fastingHours)) onChange(p);
  };

  const row = (key: string, title: string, detail: string, selected: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      android_ripple={{ color: colors.speculumTint }}
      style={{
        minHeight: MIN_TOUCH + 8,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: space.lg,
        paddingVertical: space.md,
        gap: space.md,
        borderRadius: radius.md,
        backgroundColor: selected ? colors.speculumTint : 'transparent',
      }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          borderWidth: 2,
          borderColor: selected ? colors.speculum : colors.silt,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selected && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.speculum }} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone="silt">
          {detail}
        </Text>
      </View>
    </Pressable>
  );

  // In a sheet the presets sit in a two-column grid, so the sheet stays short enough to
  // rise above the keyboard when the custom-hours field is focused.
  const tile = (p: Protocol) => {
    const selected = value.label === p.label && !customOpen;
    return (
      <Pressable
        key={p.label}
        onPress={() => {
          setCustomOpen(false);
          void choose(p);
        }}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        android_ripple={{ color: colors.speculumTint }}
        style={{
          width: '48.5%',
          minHeight: MIN_TOUCH + 16,
          justifyContent: 'center',
          paddingHorizontal: space.lg,
          paddingVertical: space.md,
          borderRadius: radius.md,
          borderWidth: 1.5,
          borderColor: selected ? colors.speculum : colors.divider,
          backgroundColor: selected ? colors.speculumTint : 'transparent',
        }}
      >
        <Text variant="bodyStrong">{formatProtocol(p)}</Text>
        <Text variant="caption" tone="silt">
          {p.label === 'OMAD' ? 'One meal a day' : `${p.fastingHours}h fasting`}
        </Text>
      </Pressable>
    );
  };

  return (
    <View accessibilityRole="radiogroup" style={{ gap: space.xs }}>
      {inSheet ? (
        <View
          style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.sm, marginBottom: space.sm }}
        >
          {PRESETS.map(tile)}
        </View>
      ) : (
        PRESETS.map((p) =>
          row(
            p.label,
            formatProtocol(p),
            p.label === 'OMAD' ? 'One meal a day, 23 hours fasting' : `${p.fastingHours} hours fasting, ${24 - p.fastingHours} hours eating`,
            value.label === p.label && !customOpen,
            () => {
              setCustomOpen(false);
              void choose(p);
            },
          ),
        )
      )}
      {row(
        'custom',
        value.label === 'custom' ? `Custom: ${formatProtocol(value)}` : 'Custom',
        'Any number of hours, including multi-day fasts',
        customOpen || value.label === 'custom',
        () => setCustomOpen(true),
      )}
      {customOpen && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg }}>
          <Input
            value={customText}
            onChangeText={(t) => setCustomText(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder="Hours"
            placeholderTextColor={colors.silt}
            accessibilityLabel="Fasting hours"
            maxLength={4}
            style={{
              flex: 1,
              minHeight: MIN_TOUCH,
              borderRadius: radius.sm,
              borderWidth: 1,
              borderColor: colors.divider,
              backgroundColor: colors.pondmist,
              color: colors.reed,
              paddingHorizontal: space.md,
              fontFamily: fonts.regular,
              fontSize: 17,
            }}
          />
          <Button
            label={customHours ? `Use ${customHours}h` : 'Use'}
            disabled={!customHours}
            onPress={() => customHours && void choose(protocolFor(customHours, 'custom'))}
          />
        </View>
      )}
    </View>
  );
}
