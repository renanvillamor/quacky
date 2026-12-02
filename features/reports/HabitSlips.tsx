import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { FilterChip } from '@/components/FilterChip';
import { StatRow } from '@/components/StatRow';
import { StateView } from '@/components/StateView';
import { Text } from '@/components/Text';
import { HABITS } from '@/features/habits/catalog';
import { useHabitStore } from '@/features/habits/habitStore';
import { bucketsOf, slipRange, slipReport, type Bucket, type HabitSlipRow, type SlipPeriod } from '@/features/habits/slips';
import { deviceTimeZone, deviceToday } from '@/lib/device';
import { plural } from '@/lib/format';
import type { DateRange, LocalDate } from '@/lib/metrics';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { MIN_TOUCH } from '@/lib/theme/tokens';
import { formatRange } from './period';

const PERIODS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const;

const utc = (d: LocalDate) => new Date(`${d}T12:00:00Z`);
const label = (period: SlipPeriod, b: Bucket) =>
  period === 'week'
    ? utc(b.from).toLocaleDateString(undefined, { weekday: 'narrow', timeZone: 'UTC' })
    : period === 'year'
      ? utc(b.from).toLocaleDateString(undefined, { month: 'narrow', timeZone: 'UTC' })
      : '';
const rangeText = (period: SlipPeriod, r: DateRange) => (period === 'year' ? r.from.slice(0, 4) : formatRange(period, r));

/**
 * Habit slips for a week, month or year: totals, then one strip per habit with a cell
 * per day (week, month) or month (year). Built from the cached streaks, so it works
 * offline and for guests alike.
 */
export function HabitSlips() {
  const { colors, radius, space } = useTheme();
  const streaks = useHabitStore((s) => s.streaks);
  const [period, setPeriod] = useState<SlipPeriod>('week');
  const [offset, setOffset] = useState(0);

  const today = deviceToday();
  const range = slipRange(period, today, offset);
  const buckets = bucketsOf(period, range);
  const report = slipReport(streaks, period, range, today, deviceTimeZone());
  const unit = period === 'year' ? 'month' : 'day';

  const nav = (dir: -1 | 1, disabled: boolean) => (
    <Pressable
      onPress={() => setOffset((o) => o + dir)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? `Previous ${period}` : `Next ${period}`}
      hitSlop={8}
      style={{ width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : 1 }}
    >
      <Text variant="heading" tone="speculum">
        {dir < 0 ? '‹' : '›'}
      </Text>
    </Pressable>
  );

  const strip = (row: HabitSlipRow) => {
    const small = period === 'month';
    return (
      <View style={{ flexDirection: 'row', gap: small ? 2 : space.xs }}>
        {buckets.map((b, i) => {
          const n = row.counts[i]!;
          const notYet = b.from > today || b.to < row.since;
          return (
            <View
              key={b.from}
              style={{
                flex: 1,
                height: small ? 18 : 28,
                borderRadius: small ? 3 : radius.sm,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: notYet ? 'transparent' : n > 0 ? colors.danger : colors.speculumTint,
                borderWidth: notYet ? 1 : 0,
                borderColor: colors.divider,
              }}
            >
              {!small && n > 0 && (
                <Text variant="caption" tabular style={{ color: colors.shell, fontSize: 12, lineHeight: 15 }}>
                  {n}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    );
  };

  const legendItem = (fill: string, border: boolean, text: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      <View
        style={{
          width: 12,
          height: 12,
          borderRadius: 3,
          backgroundColor: fill,
          borderWidth: border ? 1 : 0,
          borderColor: colors.divider,
        }}
      />
      <Text variant="caption" tone="silt">
        {text}
      </Text>
    </View>
  );

  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        <FilterChip
          title="Show slips by"
          options={PERIODS}
          value={period}
          onChange={(p) => {
            setPeriod(p);
            setOffset(0);
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm }}>
        {nav(-1, false)}
        <Text variant="bodyStrong" accessibilityRole="header" style={{ flex: 1, textAlign: 'center' }} numberOfLines={1}>
          {rangeText(period, range)}
        </Text>
        {nav(1, offset >= 0)}
      </View>

      {report.rows.length === 0 ? (
        <View style={{ backgroundColor: colors.shell, borderRadius: radius.md, marginTop: space.md }}>
          <StateView
            kind="empty"
            compact
            title={`No habits tracked this ${period}`}
            message={offset === 0 ? 'Track a habit on the Dashboard and its slips show up here.' : undefined}
          />
        </View>
      ) : (
        <>
          <StatRow
            stats={[
              { label: 'Slips', value: String(report.total) },
              { label: 'Slip-free days', value: String(report.slipFreeDays) },
              { label: 'Most slips', value: report.most ? HABITS[report.most].label : '–' },
            ]}
          />

          <View
            style={{
              backgroundColor: colors.shell,
              borderRadius: radius.md,
              padding: space.lg,
              gap: space.lg,
              marginTop: space.xl,
            }}
          >
            {report.rows.map((row) => (
              <View
                key={row.kind}
                accessible
                accessibilityLabel={`${HABITS[row.kind].label}: ${row.total === 0 ? 'no slips' : plural(row.total, 'slip')}`}
                style={{ gap: space.sm }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="label">{HABITS[row.kind].label}</Text>
                  <Text variant="label" tone={row.total > 0 ? 'reed' : 'silt'}>
                    {row.total === 0 ? 'No slips' : plural(row.total, 'slip')}
                  </Text>
                </View>
                {strip(row)}
              </View>
            ))}

            {period !== 'month' && (
              <View style={{ flexDirection: 'row', gap: space.xs }} importantForAccessibility="no-hide-descendants">
                {buckets.map((b) => (
                  <Text key={b.from} variant="caption" tone="silt" style={{ flex: 1, textAlign: 'center' }}>
                    {label(period, b)}
                  </Text>
                ))}
              </View>
            )}
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, marginTop: space.md }}>
            {legendItem(colors.speculumTint, false, `Slip-free ${unit}`)}
            {legendItem(colors.danger, false, `${unit === 'day' ? 'Day' : 'Month'} with a slip`)}
            {legendItem('transparent', true, 'Untracked or upcoming')}
          </View>
        </>
      )}
    </View>
  );
}
