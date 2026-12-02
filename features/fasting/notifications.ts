/** Local fasting reminders: halfway, hours to go, goal reached (brief §4). */
import * as Notifications from 'expo-notifications';

import type { Fast } from '@/lib/metrics';
import { formatTime } from '@/lib/format';
import { planReminders } from './reminders';
import { useReminderStore } from './reminderStore';

const CHANNEL = 'fasting-goal';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let channelReady: Promise<unknown> | null = null;
function ensureChannel() {
  // Android only shows the permission prompt once a channel exists.
  channelReady ??= Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Fasting reminders',
    description: 'Halfway, hours-to-go and goal-reached reminders for your fast.',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  return channelReady;
}

export type PermissionResult = 'granted' | 'denied';

/**
 * Asks for notification permission (Android 13+) the first time a fast starts, not at
 * launch. A denial is respected: fasting works the same, just without the alert.
 */
export async function ensureNotificationPermission(): Promise<PermissionResult> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return 'granted';
  if (!current.canAskAgain) return 'denied';
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted ? 'granted' : 'denied';
}

/**
 * Schedules the fast's reminders (halfway, hours to go, goal) that are switched on in
 * Profile > Fasting > Reminders. Returns their ids; empty if notifications are off.
 */
export async function scheduleFastReminders(fast: Fast): Promise<string[]> {
  const planned = planReminders(fast, useReminderStore.getState().enabled, Date.now(), formatTime);
  if (planned.length === 0) return [];
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return [];
  await ensureChannel();
  const ids: string[] = [];
  for (const r of planned) {
    ids.push(
      await Notifications.scheduleNotificationAsync({
        content: { title: r.title, body: r.body, data: { fastId: fast.id, reminder: r.kind } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
      }),
    );
  }
  return ids;
}

export async function cancelReminders(ids: string[]): Promise<void> {
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}

/** Cancels every scheduled reminder (e.g. on sign-out). */
export async function cancelAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}
