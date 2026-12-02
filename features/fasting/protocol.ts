/** Fasting protocols (brief §3). */

export type PresetLabel = '12:12' | '14:10' | '16:8' | '18:6' | '20:4' | 'OMAD';
export type ProtocolLabel = PresetLabel | 'custom';

export interface Protocol {
  label: ProtocolLabel;
  fastingHours: number;
}

export const PRESETS: readonly { label: PresetLabel; fastingHours: number }[] = [
  { label: '12:12', fastingHours: 12 },
  { label: '14:10', fastingHours: 14 },
  { label: '16:8', fastingHours: 16 },
  { label: '18:6', fastingHours: 18 },
  { label: '20:4', fastingHours: 20 },
  { label: 'OMAD', fastingHours: 23 },
];

export const DEFAULT_PROTOCOL: Protocol = { label: '16:8', fastingHours: 16 };

/** Goals at or above this need a confirmation and a gentle note (brief §3). */
export const EXTENDED_FAST_HOURS = 24;

export function isValidFastingHours(hours: number): boolean {
  return Number.isInteger(hours) && hours >= 1;
}

/** Parse user input for a custom goal. Whole numbers of 1 or more, no upper limit. */
export function parseCustomHours(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const hours = Number(trimmed);
  return isValidFastingHours(hours) ? hours : null;
}

/** The preset matching these hours, or `custom`. */
export function protocolFor(hours: number, preferLabel?: ProtocolLabel): Protocol {
  const preset = PRESETS.find((p) => p.fastingHours === hours);
  if (preset && preferLabel !== 'custom') return { label: preset.label, fastingHours: hours };
  return { label: 'custom', fastingHours: hours };
}

/**
 * How a goal reads in the UI:
 *   under 24h → "F:E" (e.g. "15:9"), with OMAD shown as "OMAD (23:1)"
 *   24h and over → "36h fast"; with days for whole-day goals over 24h: "72h (3 days)"
 */
export function formatProtocol(p: Protocol): string {
  const h = p.fastingHours;
  if (p.label === 'OMAD') return 'OMAD (23:1)';
  if (h < 24) return `${h}:${24 - h}`;
  if (h > 24 && h % 24 === 0) return `${h}h (${h / 24} days)`;
  return `${h}h fast`;
}

/** Short goal description, e.g. "16 hours" or "72 hours". */
export function formatGoalHours(hours: number): string {
  return hours === 1 ? '1 hour' : `${hours} hours`;
}
