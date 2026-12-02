import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { DuckMark } from '@/components/icons';
import { useTheme } from '@/lib/theme/ThemeProvider';

interface ProgressRingProps {
  /** 0..1; values above 1 show a full ring. */
  progress: number;
  size: number;
  /** True once the goal is reached: plays the single ripple once. */
  reached: boolean;
  children?: ReactNode;
}

const STROKE = 10;
const DUCK = 26;

/**
 * The timer ring, drawn as a ripple on still water. A small duck glides along the
 * leading edge of the progress. Reaching the goal sends one ripple outward; it is
 * skipped when the system asks for reduced motion.
 */
export function ProgressRing({ progress, size, reached, children }: ProgressRingProps) {
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();

  const c = size / 2;
  const r = c - DUCK / 2 - 18;
  const circumference = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress));
  const angle = p * 2 * Math.PI - Math.PI / 2;
  const duckX = c + r * Math.cos(angle) - DUCK / 2;
  const duckY = c + r * Math.sin(angle) - DUCK / 2;

  const ripple = useSharedValue(0);
  useEffect(() => {
    if (reached && !reducedMotion) {
      ripple.value = 0;
      ripple.value = withTiming(1, { duration: 1800, easing: Easing.out(Easing.cubic) });
    }
  }, [reached, reducedMotion, ripple]);

  const rippleStyle = useAnimatedStyle(() => ({
    opacity: ripple.value === 0 ? 0 : 0.5 * (1 - ripple.value),
    transform: [{ scale: 1 + ripple.value * 0.35 }],
  }));

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            width: r * 2,
            height: r * 2,
            borderRadius: r,
            borderWidth: 2,
            borderColor: colors.speculum,
          },
          rippleStyle,
        ]}
      />
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        {/* Two faint outer rings: the still-water ripple. */}
        <Circle cx={c} cy={c} r={r + 16} stroke={colors.divider} strokeWidth={1} fill="none" />
        <Circle cx={c} cy={c} r={r - 16} stroke={colors.divider} strokeWidth={1} fill="none" opacity={0.6} />
        <Circle cx={c} cy={c} r={r} stroke={colors.speculumTint} strokeWidth={STROKE} fill="none" />
        {p > 0 && (
          <Circle
            cx={c}
            cy={c}
            r={r}
            stroke={colors.speculum}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - p)}
            transform={`rotate(-90 ${c} ${c})`}
          />
        )}
      </Svg>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: duckX,
          top: duckY,
          width: DUCK,
          height: DUCK,
          borderRadius: DUCK / 2,
          backgroundColor: colors.duckPond,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <DuckMark color={colors.duck} size={18} />
      </View>
      {/* Keep the timer inside the ring so long times shrink instead of touching it. */}
      {children !== undefined && <View style={{ alignItems: 'center', width: r * 2 - STROKE * 2 - 48 }}>{children}</View>}
    </View>
  );
}
