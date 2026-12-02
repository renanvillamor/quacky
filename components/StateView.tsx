import { ActivityIndicator, View } from 'react-native';

import { useTheme } from '@/lib/theme/ThemeProvider';
import { Button } from './Button';
import { DuckMark } from './icons';
import { Text } from './Text';

type Kind = 'loading' | 'empty' | 'error' | 'offline';

interface StateViewProps {
  kind: Kind;
  title?: string;
  message?: string;
  action?: { label: string; onPress: () => void };
  /** Shorter block for use inside a section. */
  compact?: boolean;
}

/** Loading, empty, error and offline states (brief §11). Errors say what to do next. */
export function StateView({ kind, title, message, action, compact }: StateViewProps) {
  const { colors, space } = useTheme();

  if (kind === 'loading') {
    return (
      <View style={{ paddingVertical: compact ? space.xl : space.xxxl, alignItems: 'center' }}>
        <ActivityIndicator color={colors.speculum} accessibilityLabel="Loading" />
      </View>
    );
  }

  const defaults: Record<Exclude<Kind, 'loading'>, { title: string; message: string }> = {
    empty: { title: 'Nothing here yet', message: '' },
    error: { title: 'Couldn’t load this', message: 'Pull to refresh or try again.' },
    offline: { title: 'You’re offline', message: 'Connect to the internet to see this. Your timer keeps running.' },
  };

  return (
    <View
      accessibilityLiveRegion={kind === 'empty' ? 'none' : 'polite'}
      style={{ paddingVertical: compact ? space.lg : space.xxl, alignItems: 'center', gap: space.sm }}
    >
      {kind === 'empty' && !compact && <DuckMark color={colors.silt} size={32} />}
      <Text variant="bodyStrong" style={{ textAlign: 'center' }}>
        {title ?? defaults[kind].title}
      </Text>
      {(message ?? defaults[kind].message) !== '' && (
        <Text tone="silt" style={{ textAlign: 'center' }}>
          {message ?? defaults[kind].message}
        </Text>
      )}
      {action && <Button label={action.label} variant="secondary" onPress={action.onPress} style={{ marginTop: space.sm }} />}
    </View>
  );
}
