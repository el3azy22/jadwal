import * as Calendar from 'expo-calendar/legacy';
import { Platform } from 'react-native';
import { chs, Day, Match } from './model';

/** نافذة التقويم نفسها حق الجهاز؛ التطبيق ما يقرأ التقويم */
export async function addToCalendar(m: Match, d: Day): Promise<string> {
  const T = d.raw.teams, C = chs(m, d.raw).filter(c => c !== 'na').map(c => d.raw.channels[c][0] + (m.com?.[c] ? ` (المعلق: ${m.com[c]})` : ''));
  const ev = {
    title: `${T[m.home].ar} × ${T[m.away].ar}`, startDate: new Date(m.t), endDate: new Date(m.t + 2 * 36e5), location: m.v ?? '',
    notes: [d.raw.leagues[m.league].ar, C.length ? 'القنوات: ' + C.join('، ') : ''].filter(Boolean).join('\n'),
  };
  try {
    if (Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) < 17) {
      const p = await Calendar.requestCalendarPermissionsAsync();
      if (!p.granted) return 'اسمح للتطبيق بالتقويم من إعدادات الجهاز.';
    }
    const r = await Calendar.createEventInCalendarAsync(ev);
    return r.action === 'saved' ? 'أُضيفت المباراة إلى تقويمك.' : '';
  } catch { return 'تعذّر فتح التقويم.'; }
}
