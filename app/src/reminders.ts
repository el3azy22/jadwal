import { Day, Match, Pick, chs, mine, st } from './model';
import type { Settings } from './store';
import { hm, per } from './time';

export type Plan = { id: string; at: number; title: string; body: string; m: Match };

/** هل بنذكّر بهالمباراة؟ الجرس يغلب، وبعده فرقك */
export function wants(s: Settings, d: Day, m: Match, nt: string[]) {
  const b = s.bells[m.id];
  if (b !== undefined) return b > 0;
  return mine(s.teams.filter(t => !t.off), m, d.raw, nt).length > 0;
}
export const lead = (n: number) => (n === 10 ? '10 دقائق' : n === 60 ? 'ساعة' : '30 دقيقة');

/** نص التنبيه من بيانات الجدول فقط: قناة أو معلق غير معروف ما ينذكر */
export function text(s: Settings, d: Day, m: Match, atStart: boolean) {
  const T = d.raw.teams, C = chs(m, d.raw).filter(c => c !== 'na');
  const names = C.slice(0, 2).map(c => d.raw.channels[c][0]);
  const coms = [...new Set([...C.map(c => m.com?.[c]), ...(m.cm ?? [])].filter(Boolean))].slice(0, 2);
  const title = `${T[m.home].ar} × ${T[m.away].ar} ${atStart ? 'تبدأ الآن' : 'بعد ' + lead(s.lead)}`;
  const l1 = `${hm(m.c)} ${per(m.c)}` + (s.ch && names.length ? ` على ${names.join(' و')}` : '');
  return { title, body: s.com && coms.length ? `${l1}\nالمعلق: ${coms.join('، ')}` : l1 };
}
/** كل التنبيهات القادمة من الأيام المعروفة. آيفون يسمح بـ64 تنبيهاً مجدولاً */
export function plan(s: Settings, days: Day[], nt: string[], now = Date.now()): Plan[] {
  if (!s.remind) return [];
  const out: Plan[] = [];
  days.forEach(d => d.ord.forEach(m => {
    if (st(m, d.raw.built, now) !== 'up' || !wants(s, d, m, nt)) return;
    const start = s.bells[m.id] === 2, at = start ? m.t : m.t - s.lead * 6e4;
    if (at > now + 5000 && !out.some(o => o.id === m.id)) out.push({ id: m.id, at, m, ...text(s, d, m, start) });
  }));
  return out.sort((a, b) => a.at - b.at).slice(0, 60);
}
