import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { getLocales } from 'expo-localization';
import { Platform } from 'react-native';
import { card } from './notify-card';
import { Plan } from './reminders';
import type { Fresh } from './model';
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

/** الآيفون يحط العنوان على حسب لغة الجهاز (إنجليزي = يسار)، والنص على حسب لغة الكلام. فعلى جهاز مب عربي نكتب السطرين في النص عشان يطلعون يمين */
export const titleLeft = () => Platform.OS === 'ios' && getLocales()[0]?.textDirection !== 'rtl';
const lines = (title: string, body: string) => (titleLeft() ? { title: ' ', body: `${title}\n${body}` } : { title, body });

let chain: Promise<unknown> = Promise.resolve();
/** يعيد جدولة كل التنبيهات من جديد، مرة وحدة في كل وقت */
export function schedule(ps: Plan[], st: Settings) {
  chain = chain.then(async () => {
    if ((await perm()) !== 'granted') return;
    await Notifications.setNotificationChannelAsync('matches', { name: 'تنبيه المباريات', importance: Notifications.AndroidImportance.HIGH });
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const p of ps) await Notifications.scheduleNotificationAsync({
      identifier: p.id, content: { ...lines(p.title, p.body), sound: 'default', categoryIdentifier: 'match', data: { id: p.id, ...card(p, st) } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(p.at), channelId: 'matches' },
    });
  }).catch(e => console.warn('notify', e));
  return chain;
}
/** إشعار هدف أو شوط (i = 2) ياي من السيرفر: رقم المباراة والنتيجة اللي فيه. إلغاء الهدف ما فيه نتيجة، فنسأل السيرفر */
function goal(n: Notifications.Notification): { id: string; f?: Fresh } | null {
  const d = n.request.content.data as { id?: unknown; s?: [number, number]; i?: 0 | 1 | 2; min?: string; p?: string; g?: string } | undefined;
  if ((n.request.trigger as { type?: string } | null)?.type !== 'push' || typeof d?.id !== 'string') return null;
  const at = n.date < 1e12 ? n.date * 1e3 : n.date;
  return Date.now() - at > 4 * 36e5 ? null : { id: d.id, f: Array.isArray(d.s) ? { s: d.s, at, mn: d.i === 2 ? [d.g === 'h1' ? 0 : 46, Math.floor(at / 1e3)] : undefined, add: d.i === 0 || d.i === 1 ? [d.i, d.p ?? '', d.min ?? '', d.g ?? 'n'] : undefined } : undefined };
}
/** وصل هدف والتطبيق مفتوح، أو انضغط إشعاره */
export function onGoal(f: (id: string, x?: Fresh) => void) {
  const go = (n?: Notifications.Notification) => { const g = n && goal(n); if (g) f(g.id, g.f); };
  go(Notifications.getLastNotificationResponse()?.notification);
  const a = Notifications.addNotificationReceivedListener(go), b = Notifications.addNotificationResponseReceivedListener(r => go(r.notification));
  return () => { a.remove(); b.remove(); };
}
/** فتح التطبيق من الأيقونة وإشعار الهدف بعده في الشاشة */
export const goalWaiting = async () => { try { return (await Notifications.getPresentedNotificationsAsync()).some(goal); } catch { return false; } };
/** share = انضغط زر «شارك المباراة» تحت الصورة الكبيرة */
export function onOpen(f: (id: string, share: boolean) => void) {
  // match للتذكير وgoal للهدف: الاثنين لهم صورة كبيرة في targets/notify
  for (const c of ['match', 'goal']) Notifications.setNotificationCategoryAsync(c, [{ identifier: 'share', buttonTitle: 'شارك المباراة', options: { opensAppToForeground: true } }]).catch(e => console.warn('category', e));
  const go = (r: Notifications.NotificationResponse | null) => { const id = r?.notification.request.content.data?.id; if (typeof id === 'string') f(id, r?.actionIdentifier === 'share'); };
  go(Notifications.getLastNotificationResponse());
  const s = Notifications.addNotificationResponseReceivedListener(go);
  return () => s.remove();
}
