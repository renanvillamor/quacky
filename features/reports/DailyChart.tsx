import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, G, Line, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';

import { Text } from '@/components/Text';
import { formatHoursShort, formatLocalDate } from '@/lib/format';
import type { DailyBar, DayStatus } from '@/lib/metrics';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { fonts } from '@/lib/theme/tokens';
import { yScale } from './period';

interface DailyChartProps {
  bars: DailyBar[];
  /** The goal line; usually the most common goal in the period. */
  goalHours: number;
  kind: 'week' | 'month';
}

const HEIGHT = 200;
const AXIS_W = 36;
const LABEL_H = 22;
const PAD_TOP = 14;
const MAX_BAR = 24;
const GAP = 2;
const RADIUS = 4;

const STATUS_TEXT: Record<DayStatus, string> = {
  hit: 'goal reached',
  miss: 'goal missed',
  pending: 'fast still running',
  neutral: 'covered by a longer fast',
  empty: 'no fast',
};

/** Bar with a 4px rounded top and a square baseline. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(RADIUS, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

export function DailyChart({ bars, goalHours, kind }: DailyChartProps) {
  const { colors, space } = useTheme();
  const { width: screenW } = useWindowDimensions();
  const [selected, setSelected] = useState<string | null>(null);

  const width = screenW - space.xl * 2;
  const plotW = width - AXIS_W;
  const plotH = HEIGHT - LABEL_H - PAD_TOP;
  const slot = plotW / Math.max(bars.length, 1);
  const barW = Math.max(3, Math.min(MAX_BAR, slot - GAP * 2, slot * 0.62));
  const { top, step } = yScale(Math.max(goalHours, ...bars.map((b) => b.hours)));
  const y = (h: number) => PAD_TOP + plotH - (h / top) * plotH;
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);

  const sel = bars.find((b) => b.date === selected) ?? null;

  const showLabel = (i: number, date: string) =>
    kind === 'week' || [1, 8, 15, 22, 29].includes(Number(date.slice(8)));
  const dayLabel = (date: string) =>
    kind === 'week' ? formatLocalDate(date, { weekday: 'narrow' }) : String(Number(date.slice(8)));

  return (
    <View>
      {/* Details for the tapped day (the touch equivalent of a hover tooltip). */}
      <View style={{ minHeight: 44, justifyContent: 'center' }} accessibilityLiveRegion="polite">
        {sel ? (
          <Text>
            <Text variant="bodyStrong">{formatLocalDate(sel.date)}</Text>
            <Text tone="silt">
              {'  '}
              {sel.hours > 0 ? `${formatHoursShort(sel.hours)}, ` : ''}
              {STATUS_TEXT[sel.status]}
            </Text>
          </Text>
        ) : (
          <Text tone="silt" variant="caption">
            Tap a day for details.
          </Text>
        )}
      </View>

      <View style={{ width, height: HEIGHT }}>
        <Svg width={width} height={HEIGHT}>
          <Defs>
            <Pattern id="covered" patternUnits="userSpaceOnUse" width={5} height={5} patternTransform="rotate(45)">
              <Line x1={0} y1={0} x2={0} y2={5} stroke={colors.silt} strokeWidth={1.2} opacity={0.55} />
            </Pattern>
          </Defs>

          {/* Recessive hairline grid and y labels. */}
          {ticks.map((t) => (
            <G key={t}>
              <Line x1={AXIS_W} x2={width} y1={y(t)} y2={y(t)} stroke={colors.divider} strokeWidth={1} />
              <SvgText
                x={AXIS_W - 8}
                y={y(t) + 4}
                fontSize={11}
                fontFamily={fonts.regular}
                fill={colors.silt}
                textAnchor="end"
              >
                {`${t}h`}
              </SvgText>
            </G>
          ))}

          {bars.map((b, i) => {
            const cx = AXIS_W + slot * i + slot / 2;
            const x = cx - barW / 2;
            const isSel = b.date === selected;
            return (
              <G key={b.date} opacity={selected && !isSel ? 0.45 : 1}>
                {b.status === 'neutral' && (
                  <Rect x={cx - (slot - GAP) / 2} y={y(0) - 8} width={slot - GAP} height={8} fill="url(#covered)" />
                )}
                {b.status === 'pending' && (
                  <Rect x={x} y={y(0) - 3} width={barW} height={3} rx={1.5} fill={colors.speculum} opacity={0.5} />
                )}
                {b.hours > 0 &&
                  (b.status === 'hit' ? (
                    <Path d={barPath(x, y(b.hours), barW, y(0) - y(b.hours))} fill={colors.speculum} />
                  ) : (
                    // Missed: same shape, hollow, so it reads without colour.
                    <Path
                      d={barPath(x + 0.75, y(b.hours) + 0.75, barW - 1.5, y(0) - y(b.hours) - 0.75)}
                      fill={colors.speculumTint}
                      stroke={colors.speculum}
                      strokeWidth={1.5}
                    />
                  ))}
                {showLabel(i, b.date) && (
                  <SvgText
                    x={cx}
                    y={HEIGHT - 6}
                    fontSize={11}
                    fontFamily={isSel ? fonts.semibold : fonts.regular}
                    fill={isSel ? colors.reed : colors.silt}
                    textAnchor="middle"
                  >
                    {dayLabel(b.date)}
                  </SvgText>
                )}
              </G>
            );
          })}

          {/* Goal line, labelled once at its end. */}
          <Line x1={AXIS_W} x2={width} y1={y(goalHours)} y2={y(goalHours)} stroke={colors.reed} strokeWidth={2} opacity={0.7} />
          <SvgText
            x={width}
            y={y(goalHours) - 6}
            fontSize={11}
            fontFamily={fonts.medium}
            fill={colors.reed}
            textAnchor="end"
          >
            {`Goal ${goalHours}h`}
          </SvgText>
        </Svg>

        {/* Hit targets: the whole column, wider than the mark. Also the screen-reader list. */}
        <View style={{ position: 'absolute', left: AXIS_W, top: 0, right: 0, bottom: 0, flexDirection: 'row' }}>
          {bars.map((b) => (
            <Pressable
              key={b.date}
              style={{ width: slot, height: '100%' }}
              onPress={() => setSelected((s) => (s === b.date ? null : b.date))}
              accessibilityRole="button"
              accessibilityLabel={`${formatLocalDate(b.date, { weekday: 'long', day: 'numeric', month: 'long' })}: ${
                b.hours > 0 ? `${formatHoursShort(b.hours).replace('h', ' hours')}, ` : ''
              }${STATUS_TEXT[b.status]}`}
            />
          ))}
        </View>
      </View>

      {/* Key: bar styles carry meaning, so name them. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, marginTop: space.md }}>
        <KeyItem label="Goal reached">
          <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: colors.speculum }} />
        </KeyItem>
        <KeyItem label="Missed">
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 3,
              borderWidth: 1.5,
              borderColor: colors.speculum,
              backgroundColor: colors.speculumTint,
            }}
          />
        </KeyItem>
        <KeyItem label="Covered by a longer fast">
          <Svg width={12} height={12}>
            <Defs>
              <Pattern id="covered-key" patternUnits="userSpaceOnUse" width={5} height={5} patternTransform="rotate(45)">
                <Line x1={0} y1={0} x2={0} y2={5} stroke={colors.silt} strokeWidth={1.2} opacity={0.55} />
              </Pattern>
            </Defs>
            <Rect width={12} height={12} rx={3} fill="url(#covered-key)" />
          </Svg>
        </KeyItem>
      </View>
    </View>
  );
}

function KeyItem({ label, children }: { label: string; children: React.ReactNode }) {
  const { space } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      {children}
      <Text variant="caption" tone="silt">
        {label}
      </Text>
    </View>
  );
}
