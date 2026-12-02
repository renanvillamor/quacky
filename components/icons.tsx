import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { ColorValue } from 'react-native';

interface IconProps {
  color: ColorValue;
  size?: number;
  /** Filled variant for the active tab. */
  filled?: boolean;
}

const stroke = (color: ColorValue) => ({
  stroke: color,
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  fill: 'none',
});

/** Dashboard tab: the screen's own layout, one wide tile over two small ones. */
export function DashboardIcon({ color, size = 24, filled }: IconProps) {
  const f = filled ? color : 'none';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={3.5} y={3.5} width={17} height={9} rx={2.2} {...stroke(color)} fill={f} />
      <Rect x={3.5} y={15.5} width={7.5} height={5} rx={1.6} {...stroke(color)} fill={f} />
      <Rect x={13} y={15.5} width={7.5} height={5} rx={1.6} {...stroke(color)} fill={f} />
    </Svg>
  );
}

/** Reports tab: daily bars. */
export function ReportsIcon({ color, size = 24, filled }: IconProps) {
  const f = filled ? color : 'none';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={4} y={11} width={4} height={9} rx={1.2} {...stroke(color)} fill={f} />
      <Rect x={10} y={5} width={4} height={15} rx={1.2} {...stroke(color)} fill={f} />
      <Rect x={16} y={14} width={4} height={6} rx={1.2} {...stroke(color)} fill={f} />
    </Svg>
  );
}

/** Challenges tab: two overlapping rings (fasting together). */
export function ChallengesIcon({ color, size = 24, filled }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={9} cy={12} r={5.5} {...stroke(color)} fill={filled ? color : 'none'} fillOpacity={0.25} />
      <Circle cx={15} cy={12} r={5.5} {...stroke(color)} />
    </Svg>
  );
}

/** Profile tab: a person. */
export function ProfileIcon({ color, size = 24, filled }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={8.5} r={3.8} {...stroke(color)} fill={filled ? color : 'none'} />
      <Path d="M4.5 20c1.2-3.6 4.1-5.5 7.5-5.5s6.3 1.9 7.5 5.5" {...stroke(color)} />
    </Svg>
  );
}

/** A small down chevron, for controls that open a list. */
export function ChevronDownIcon({ color, size = 16 }: Omit<IconProps, 'filled'>) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M6 9.5l6 6 6-6" {...stroke(color)} strokeWidth={2.4} />
    </Svg>
  );
}

/** A check mark, for the chosen option in a list. */
export function CheckIcon({ color, size = 22 }: Omit<IconProps, 'filled'>) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 12.5l4.5 4.5L19 7.5" {...stroke(color)} strokeWidth={2.4} />
    </Svg>
  );
}

/** Back: a left arrow. */
export function BackIcon({ color, size = 24 }: Omit<IconProps, 'filled'>) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M19 12H5.5M11 5.5 4.5 12l6.5 6.5" {...stroke(color)} strokeWidth={2} />
    </Svg>
  );
}

/**
 * The Quacky duck: a calm side silhouette used on the timer ring, empty states and
 * the goal-reached moment. Drawn in a 24x24 box, facing right.
 */
export function DuckMark({ color, size = 24 }: Omit<IconProps, 'filled'>) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d="M15.2 5.2c1.9 0 3.3 1.4 3.3 3.1 0 .4-.1.8-.2 1.1l2.6.7c.3.1.3.5 0 .6l-2.9.9c-.3 1.5-.6 2.4-.2 3.4 2.6.1 4.1 1.6 4.1 3.2 0 1.9-2.5 3.3-7.9 3.3H9.3C5.1 21.5 2 19.2 2 16.1c0-.6.4-.9.9-.7 1.6.7 3.3.8 5 .3 1.8-.5 3.5-1.6 4.4-3.2.4-.7.3-1.6-.1-2.3-.4-.6-.6-1.3-.6-2 0-1.7 1.6-3 3.6-3z"
        fill={color}
      />
    </Svg>
  );
}
