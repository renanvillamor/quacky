import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '@/lib/theme/ThemeProvider';
import type { Palette, TypeVariant } from '@/lib/theme/tokens';

export interface TextProps extends RNTextProps {
  variant?: TypeVariant;
  /** A palette token name. Defaults to `reed`. */
  tone?: keyof Palette;
  /** Use fixed-width digits so changing numbers don't shift the layout. */
  tabular?: boolean;
}

export function Text({ variant = 'body', tone = 'reed', tabular, style, ...rest }: TextProps) {
  const { colors, type } = useTheme();
  return (
    <RNText
      // Font scaling stays on (system default); layouts must allow text to grow.
      style={[
        type[variant],
        { color: colors[tone] },
        tabular && { fontVariant: ['tabular-nums'] },
        style,
      ]}
      {...rest}
    />
  );
}
