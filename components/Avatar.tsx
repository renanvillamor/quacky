import { Image } from 'expo-image';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/ThemeProvider';
import { fonts } from '@/lib/theme/tokens';
import { Text } from './Text';

interface AvatarProps {
  username: string | null;
  url: string | null;
  size?: number;
}

/** Profile picture, or the username's initials when there is none (brief §2b.4). */
export function Avatar({ username, url, size = 40 }: AvatarProps) {
  const { colors } = useTheme();
  const initials =
    (username ?? '')
      .split('_')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]!.toUpperCase())
      .join('') || '?';

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.speculumTint,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {url ? (
        <Image source={{ uri: url }} style={{ width: size, height: size }} contentFit="cover" transition={150} />
      ) : (
        <Text
          tone="speculum"
          allowFontScaling={false}
          style={{ fontFamily: fonts.semibold, fontSize: size * 0.38, lineHeight: size * 0.5 }}
        >
          {initials}
        </Text>
      )}
    </View>
  );
}
