import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { card } from './notify-card';
import { Plan } from './reminders';
import type { Settings } from './store';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});
export type Perm = 'granted' | 'denied' | 'ask';
const read = (p: Notifications.NotificationPermissionsStatus): Perm => (p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'denied');
export const perm = async () => read(await Notifications.getPermissionsAsync());
export const askPerm = async () => read(await Notifications.requestPermissionsAsync());
/** عنوان هالجهاز عند خدمة الإشعارات، نستخدمه للأهداف بس */
export const pushToken = async () => (await Notifications.getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId })).data;

let chain: Promise<unknown> = Promise.resolve();
/** يعيد جدولة كل التنبيهات من جديد، مرة وحدة في كل وقت */
export function schedule(ps: Plan[], st: Settings) {
  chain = chain.then(async () => {
    if ((await perm()) !== 'granted') return;
    await Notifications.setNotificationChannelAsync('matches', { name: 'تنبيه المباريات', importance: Notifications.AndroidImportance.HIGH });
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const p of ps) await Notifications.scheduleNotificationAsync({
      identifier: p.id, content: { title: p.title, body: p.body, sound: 'default', categoryIdentifier: 'match', data: { id: p.id, ...card(p, st) } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(p.at), channelId: 'matches' },
    });
  }).catch(e => console.warn('notify', e));
  return chain;
}
/** share = انضغط زر «شارك المباراة» تحت الصورة الكبيرة */
export function onOpen(f: (id: string, share: boolean) => void) {
  // match للتذكير وgoal للهدف: الاثنين لهم صورة كبيرة في targets/notify
  for (const c of ['match', 'goal']) Notifications.setNotificationCategoryAsync(c, [{ identifier: 'share', buttonTitle: 'شارك المباراة', options: { opensAppToForeground: true } }]).catch(e => console.warn('category', e));
  const go = (r: Notifications.NotificationResponse | null) => { const id = r?.notification.request.content.data?.id; if (typeof id === 'string') f(id, r?.actionIdentifier === 'share'); };
  go(Notifications.getLastNotificationResponse());
  const s = Notifications.addNotificationResponseReceivedListener(go);
  return () => s.remove();
}
