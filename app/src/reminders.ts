import { Day, Match, Pick, mine, st } from './model';
import type { Settings } from './store';
import { hm, per } from './time';

export type Plan = { id: string; at: number; title: string; body: string; m: Match; d: Day };

/** هل بنذكّر بهالمباراة؟ الجرس يغلب، وبعده فرقك */
export function wants(s: Settings, d: Day, m: Match, nt: string[]) {
  const b = s.bells[m.id];
  if (b !== undefined) return b > 0;
  return mine(s.teams.filter(t => !t.off), m, d.raw, nt).length > 0;
}
export const lead = (n: number) => (n === 10 ? '10 دقائق' : n === 60 ? 'ساعة' : '30 دقيقة');

/** الإشعار الصغير مختصر: المباراة ووقتها بس. القنوات والمعلقين في الصورة الكبيرة (notify-card.ts) */
export function text(s: Settings, d: Day, m: Match, atStart: boolean) {
  const T = d.raw.teams, time = `${hm(m.c)} ${per(m.c)}`;
  return { title: `${T[m.home].ar} × ${T[m.away].ar} ${atStart ? 'تبدأ الآن' : 'بعد ' + lead(s.lead)}`, body: atStart ? time : `تبدأ ${time}` };
}
/** كل التنبيهات القادمة من الأيام المعروفة. آيفون يسمح بـ64 تنبيهاً مجدولاً */
export function plan(s: Settings, days: Day[], nt: string[], now = Date.now()): Plan[] {
  if (!s.remind) return [];
  const out: Plan[] = [];
  days.forEach(d => d.ord.forEach(m => {
    if (st(m, d.raw.built, now) !== 'up' || !wants(s, d, m, nt)) return;
    const start = s.bells[m.id] === 2, at = start ? m.t : m.t - s.lead * 6e4;
    if (at > now + 5000 && !out.some(o => o.id === m.id)) out.push({ id: m.id, at, m, d, ...text(s, d, m, start) });
  }));
  return out.sort((a, b) => a.at - b.at).slice(0, 60);
}
