import * as Crypto from 'expo-crypto';
import { getCalendars } from 'expo-localization';

import { localDateOf, type LocalDate } from '@/lib/metrics';

/** The device's IANA time zone, e.g. "Asia/Manila". */
export function deviceTimeZone(): string {
  return (
    getCalendars()[0]?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC'
  );
}

/** Today's date on this device. */
export function deviceToday(now: Date = new Date()): LocalDate {
  return localDateOf(now, deviceTimeZone());
}

export function newId(): string {
  return Crypto.randomUUID();
}
