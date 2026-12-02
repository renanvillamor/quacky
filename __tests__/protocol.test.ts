import { formatProtocol, parseCustomHours, protocolFor } from '@/features/fasting/protocol';

describe('fasting protocol', () => {
  test('presets read as fasting:eating', () => {
    expect(formatProtocol(protocolFor(16))).toBe('16:8');
    expect(formatProtocol(protocolFor(12))).toBe('12:12');
    expect(formatProtocol(protocolFor(23))).toBe('OMAD (23:1)');
  });

  test('custom goals under 24h show the eating window', () => {
    expect(formatProtocol(protocolFor(15))).toBe('15:9');
    expect(formatProtocol({ label: 'custom', fastingHours: 23 })).toBe('23:1');
    expect(formatProtocol(protocolFor(1))).toBe('1:23');
  });

  test('goals of 24h or more have no eating window', () => {
    expect(formatProtocol(protocolFor(24))).toBe('24h fast');
    expect(formatProtocol(protocolFor(36))).toBe('36h fast');
    expect(formatProtocol(protocolFor(48))).toBe('48h (2 days)');
    expect(formatProtocol(protocolFor(72))).toBe('72h (3 days)');
  });

  test('custom input accepts whole numbers from 1 with no upper limit', () => {
    expect(parseCustomHours('72')).toBe(72);
    expect(parseCustomHours(' 500 ')).toBe(500);
    expect(parseCustomHours('0')).toBeNull();
    expect(parseCustomHours('16.5')).toBeNull();
    expect(parseCustomHours('-3')).toBeNull();
    expect(parseCustomHours('')).toBeNull();
  });

  test('choosing custom keeps the custom label even when hours match a preset', () => {
    expect(protocolFor(16, 'custom')).toEqual({ label: 'custom', fastingHours: 16 });
    expect(protocolFor(16)).toEqual({ label: '16:8', fastingHours: 16 });
  });
});
