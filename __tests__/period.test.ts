import { chartRange, typicalGoal, yScale } from '@/features/reports/period';

describe('chart periods', () => {
  test('weeks step by seven days from the current ISO week', () => {
    expect(chartRange('week', '2026-11-29', 0)).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    expect(chartRange('week', '2026-11-29', -1)).toEqual({ from: '2026-11-16', to: '2026-11-22' });
  });

  test('months step across year boundaries', () => {
    expect(chartRange('month', '2026-11-29', 0)).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(chartRange('month', '2026-11-29', 2)).toEqual({ from: '2027-01-01', to: '2027-01-31' });
    expect(chartRange('month', '2026-01-15', -1)).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(chartRange('month', '2028-03-01', -1)).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });

  test('the goal line uses the most common goal', () => {
    expect(typicalGoal([16, 16, 18, null], 12)).toBe(16);
    expect(typicalGoal([null, null], 12)).toBe(12);
  });

  test('the y-axis grows past 24 hours for multi-day fasts', () => {
    expect(yScale(16)).toEqual({ top: 18, step: 6 });
    expect(yScale(24)).toEqual({ top: 24, step: 6 });
    expect(yScale(36)).toEqual({ top: 36, step: 12 });
    expect(yScale(72)).toEqual({ top: 72, step: 24 });
    expect(yScale(100)).toEqual({ top: 144, step: 48 });
  });
});
