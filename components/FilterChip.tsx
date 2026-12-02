import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/lib/theme/ThemeProvider';
import { MIN_TOUCH } from '@/lib/theme/tokens';
import { CheckIcon, ChevronDownIcon } from './icons';
import { ListGroup, ListRow } from './ListRow';
import { Sheet } from './Sheet';
import { Text } from './Text';

export interface FilterOption<T extends string> {
  value: T;
  /** Shown on the chip and in the list. */
  label: string;
  /** Optional explanation under the label in the list. */
  detail?: string;
}

interface FilterChipProps<T extends string> {
  /** Names the filter: the sheet title and the screen-reader label. */
  title: string;
  options: readonly FilterOption<T>[];
  value: T;
  onChange: (v: T) => void;
}

/**
 * A compact filter: a pill showing the current choice that opens a sheet with the
 * options. Takes one short row where a segmented control would take a full one.
 */
export function FilterChip<T extends string>({ title, options, value, onChange }: FilterChipProps<T>) {
  const { colors, radius, space } = useTheme();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value) ?? options[0]!;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${current.label}`}
        accessibilityHint="Opens the options"
        hitSlop={{ top: 6, bottom: 6 }}
        style={({ pressed }) => ({
          minHeight: MIN_TOUCH - 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.xs,
          paddingLeft: space.md,
          paddingRight: space.sm + 2,
          borderRadius: radius.pill,
          backgroundColor: colors.speculumTint,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text variant="label" tone="speculum" numberOfLines={1}>
          {current.label}
        </Text>
        <ChevronDownIcon color={colors.speculum} />
      </Pressable>

      {open && (
        <Sheet visible onClose={() => setOpen(false)} title={title}>
          <View>
            <ListGroup>
              {options.map((o) => (
                <ListRow
                  key={o.value}
                  title={o.label}
                  detail={o.detail}
                  onPress={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  right={o.value === value ? <CheckIcon color={colors.speculum} /> : <View style={{ width: 22 }} />}
                />
              ))}
            </ListGroup>
          </View>
        </Sheet>
      )}
    </>
  );
}

/** Lays chips out in one wrapping row. */
export function FilterRow({ children }: { children: React.ReactNode }) {
  const { space } = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{children}</View>;
}
