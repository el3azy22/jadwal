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

/** آيفون يعرض 4 أسطر بالكثير في الإشعار الصغير، والسطر يسع تقريباً 38 حرفاً */
const LINES = 4, WIDE = 38, tall = (r: string) => Math.ceil(r.length / WIDE);
const others = (n: number) => (n === 1 ? 'وقناة أخرى' : n === 2 ? 'وقناتان أخريان' : `و${n} ${n < 11 ? 'قنوات' : 'قناة'} أخرى`);

/** نص التنبيه من بيانات الجدول فقط: كل قناة في سطر وجنبها معلقها. معلق ما نعرف قناته ينكتب وحده، بلا تخمين */
export function text(s: Settings, d: Day, m: Match, atStart: boolean) {
  const T = d.raw.teams, C = chs(m, d.raw).filter(c => c !== 'na'), com = (c: string) => (s.com ? m.com?.[c] : undefined);
  const title = `${T[m.home].ar} × ${T[m.away].ar} ${atStart ? 'تبدأ الآن' : 'بعد ' + lead(s.lead)}`;
  // نفس المعلق على أكثر من قناة: سطر واحد. والقنوات بلا معلق معروف آخر شي
  const by = new Map<string, string[]>();
  if (s.ch) C.forEach(c => { const k = com(c) ?? ''; by.set(k, [...(by.get(k) ?? []), d.raw.channels[c][0]]); });
  const rows = [...by].sort((a, z) => +!a[0] - +!z[0]).map(([k, n]) => ({ n: n.length, t: n.join(' و') + (k ? ` 🎙 ${k}` : '') }));
  const free = s.com ? [...new Set([...(s.ch ? [] : C.map(com)), ...(m.cm ?? [])])].filter((x): x is string => !!x && !(s.ch && by.has(x))) : [];
  const who = free.length ? [`${free.length > 1 ? 'المعلقون' : 'المعلق'}: ${free.join('، ')}`] : [];
  const time = `${hm(m.c)} ${per(m.c)}`, top = !atStart ? [`تبدأ ${time}`] : rows.length || who.length ? [] : [time];
  const room = LINES - top.length - who.reduce((n, r) => n + tall(r), 0), all = rows.reduce((n, r) => n + tall(r.t), 0);
  const out: string[] = [];
  let used = 0, left = C.length;
  for (const r of rows) {
    // لو ما يكفي المكان للكل، نخلي سطراً لعدد الباقي
    if (out.length && used + tall(r.t) > (all > room ? room - 1 : room)) break;
    out.push(r.t); used += tall(r.t); left -= r.n;
  }
  return { title, body: [...top, ...out, ...(rows.length > out.length ? [others(left)] : []), ...who].join('\n') };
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
