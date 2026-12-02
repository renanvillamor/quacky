import { localDateOf, type Fast } from '@/lib/metrics';
import type { MetricsCase } from './metricsCases';

const HOUR_MS = 3_600_000;

/** Turn a case's compact fasts into full Fast records. */
export function toFasts(c: MetricsCase): Fast[] {
  return c.fasts.map((f, i) => {
    const tz = f.tz ?? c.tz ?? 'Asia/Manila';
    const startMs = Date.parse(f.start);
    return {
      id: `f${i + 1}`,
      startedAt: new Date(startMs).toISOString(),
      endedAt: f.hours === null ? null : new Date(startMs + f.hours * HOUR_MS).toISOString(),
      targetHours: f.target,
      startLocalDate: localDateOf(startMs, tz),
      startTimezone: tz,
    };
  });
}
