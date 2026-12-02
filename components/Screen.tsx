import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/lib/theme/ThemeProvider';
import { BackIcon } from './icons';
import { Text } from './Text';

interface ScreenProps {
  title?: string;
  /** Show a back button above the title (screens pushed over the tabs). */
  back?: boolean;
  children: ReactNode;
  /** Scrollable content (default). Set false for screens that lay out a fixed hero. */
  scroll?: boolean;
  /** Pinned below the content, above the tab bar (e.g. the leaderboard "your row"). */
  footer?: ReactNode;
  contentStyle?: ViewStyle;
}

/**
 * Edge-to-edge screen: the background runs under the status bar, and content is
 * padded by the safe-area inset instead.
 */
export function Screen({ title, back, children, scroll = true, footer, contentStyle }: ScreenProps) {
  const { colors, space } = useTheme();
  const insets = useSafeAreaInsets();

  const backButton = back ? (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={12}
      style={({ pressed }) => ({
        alignSelf: 'flex-start',
        marginLeft: -space.sm,
        marginBottom: space.md,
        padding: space.sm,
        borderRadius: 999,
        backgroundColor: pressed ? colors.divider : 'transparent',
      })}
    >
      <BackIcon color={colors.reed} />
    </Pressable>
  ) : null;

  const header =
    backButton || title ? (
      <>
        {backButton}
        {title ? (
          <Text variant="title" accessibilityRole="header" style={{ marginBottom: space.xl }}>
            {title}
          </Text>
        ) : null}
      </>
    ) : null;

  const padding: ViewStyle = {
    paddingTop: insets.top + space.xl,
    paddingHorizontal: space.xl,
    paddingBottom: space.xxl,
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.pondmist }}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[padding, contentStyle]}
          keyboardShouldPersistTaps="handled"
        >
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, padding, contentStyle]}>
          {header}
          {children}
        </View>
      )}
      {footer}
    </View>
  );
}
