import { formatClock, formatHours, formatHoursShort, formatSpan } from '@/lib/format';

const H = 3_600_000;

describe('format', () => {
  test('clock keeps counting hours past a day', () => {
    expect(formatClock(0)).toBe('00:00:00');
    expect(formatClock(12 * H + 41 * 60_000 + 7_000)).toBe('12:41:07');
    expect(formatClock(36 * H)).toBe('36:00:00');
    expect(formatClock(-5)).toBe('00:00:00');
  });

  test('spans read naturally', () => {
    expect(formatSpan(45 * 60_000)).toBe('45m');
    expect(formatSpan(3 * H + 19 * 60_000)).toBe('3h 19m');
    expect(formatSpan(2 * H)).toBe('2h');
    expect(formatSpan(52 * H)).toBe('2d 4h');
  });

  test('hours', () => {
    expect(formatHours(16)).toBe('16 hours');
    expect(formatHours(1)).toBe('1 hour');
    expect(formatHours(16.54)).toBe('16.5 hours');
    expect(formatHoursShort(72)).toBe('72h');
    expect(formatHoursShort(15.96)).toBe('16h');
  });
});
