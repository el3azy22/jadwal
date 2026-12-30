import { CRESTS } from './config';
import { Channel, Day, Match, rows } from './model';
import { Plan } from './reminders';
import type { Settings } from './store';
import { hm, per } from './time';
import { chipOf } from './ui';

/** ملف شعار القناة: نفسه محفوظ داخل الإضافة (assets/ch وtargets/notify/crests) */
const file = (x: Channel) => { const { li, own, logo } = chipOf(x); return li ? `${li[3]}.png` : own ? `${own[4]}.png` : logo ? `${logo}.png` : ''; };
/** f الملف، h ارتفاع الشعار، l الكلام جنبه، n اسم القناة لو الشعار ما نزل، d مربع غامق */
const chip = (x: Channel) => { const { li, own, lab, dark } = chipOf(x); return { f: file(x), h: Math.round((li ? li[2] : own ? own[2] : 16) * 11.5) / 10, l: lab, n: x[0], ...(dark ? { d: 1 } : {}) }; };
const side = (d: Day, k: string) => { const t = d.raw.teams[k]; return [t.ar, (CRESTS && t.logo) || '']; };
/** اختيار المستخدم: بدون قنوات أو بدون معلقين */
const pick = (s: Settings, d: Day, m: Match): Match => ({ ...m, channels: s.ch ? m.channels : [], com: s.ch && s.com ? m.com : undefined,
  cm: !s.com ? undefined : s.ch ? m.cm : [...new Set([...m.channels.map(c => m.com?.[c]), ...(m.cm ?? [])])].filter((x): x is string => !!x) });

/** بيانات الصورة الكبيرة للتذكير، ترسمها targets/notify. وبيانات الهدف يرسلها السيرفر بنفس الشكل: h, a, s, i, min, p, g */
export function card({ m, d }: Plan, s: Settings) {
  const { list, com, all, joint, own, tail } = rows(pick(s, d, m), d, 'up'), X = (c: string) => chip(d.raw.channels[c]);
  return {
    h: side(d, m.home), a: side(d, m.away), t: m.t, hm: hm(m.c), per: per(m.c), ang: ((m.c.h % 12) + m.c.m / 60) * 30,
    rows: joint ? [{ c: list.map(X), w: all }] : [...own.map(c => ({ c: [X(c)], w: com[c] ? [com[c]] : [] })), ...tail.map(r => ({ c: r.map(X), w: [] as string[] }))],
    no: s.ch && !list.length ? 'لم تُعلن القناة الناقلة' : '',
  };
}
