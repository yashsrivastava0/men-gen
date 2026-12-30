/** Messages of the phone itself: from the server (push_remote) and set by the app (push_local). */
import * as Notifications from 'expo-notifications';
import { no, permission, permissionOf, safely, yes } from './types';

const asked = permission('push_remote',
  async () => permissionOf(await Notifications.getPermissionsAsync()),
  async () => permissionOf(await Notifications.requestPermissionsAsync()));

export const push_remote = {
  ...asked,
  /** the address of this phone for messages */
  token: () => safely<string>(async () => {
    if ((await asked.status()) !== 'granted') return no('not_allowed');
    return yes((await Notifications.getExpoPushTokenAsync()).data);
  }),
};
export const push_local = {
  ...asked,
  /** shows a message after `seconds`; answers the ID that `cancel` takes */
  later: (m: { title: string; text: string; seconds: number; data?: Record<string, unknown> }) => safely<string>(async () => {
    if ((await asked.status()) !== 'granted') return no('not_allowed');
    return yes(await Notifications.scheduleNotificationAsync({
      content: { title: m.title, body: m.text, data: m.data ?? {} },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(1, m.seconds) },
    }));
  }),
  cancel: (id: string) => safely<null>(async () => {
    await Notifications.cancelScheduledNotificationAsync(id);
    return yes(null);
  }),
};
/** For the shell: a touch on a message of the phone. */
export function onNotificationTouch(fn: (data: Record<string, unknown>) => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => fn(r.notification.request.content.data ?? {}));
  return () => sub.remove();
}
