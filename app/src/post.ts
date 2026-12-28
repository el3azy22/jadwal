import { chs, Day, Match, shown, st, word } from './model';
import { hm, longDay, per, tzName } from './time';

export const STORE = 'https://apps.apple.com/app/id6851832182';
/** حد المنشور في X هو 280، والرابط ينحسب 23 مهما كان طوله، والرمز التعبيري 2 */
const MAX = 280, LINK = 23;
const size = (t: string) => [...t].reduce((n, c) => n + (c.codePointAt(0)! > 0x10ff ? 2 : 1), 0);

/** كلام المنشور مع صورة المباراة: الفريقان، البطولة، الوقت أو النتيجة، القنوات والمعلقون، ثم رابط التطبيق */
export function postText(m: Match, d: Day, now = Date.now()) {
  const { teams, leagues, channels } = d.raw, s = st(m, d.raw.built, now), h = teams[m.home].ar, a = teams[m.away].ar, com = m.com ?? {};
  const top = shown(m, s) ? `${h} ${m.score![0]} - ${m.score![1]} ${a}` : `${h} × ${a}`;
  const pens = m.pens && s === 'ft' ? ` (ركلات الترجيح ${m.pens[0]} - ${m.pens[1]})` : '';
  const when = s === 'up' ? [`🗓 ${longDay(m.c.d)}`, `⏰ ${hm(m.c)} ${per(m.c)} ${tzName()}`] : s === 'live' ? ['🔴 مباشر الآن'] : s === 'ft' ? [`🗓 ${longDay(m.c.d)}`] : [`⏰ ${word(m, s)}`];
  const head = [`⚽ ${top}${pens}`, `🏆 ${leagues[m.league].ar}`, ...when], tail = ['', '', '📲 حمّل جدول المباريات:'];
  // معلق واحد للمباراة: سطر للقنوات وسطر له. ولو لكل قناة معلقها، يجي جنبها. وعقب المباراة ما نحتاجهم
  const list = s === 'ft' || s === 'pst' ? [] : chs(m, d.raw).filter(c => c !== 'na'), name = (c: string) => channels[c][0], who = [...new Set([...list.map(c => com[c]), ...(m.cm ?? [])].filter(Boolean))];
  const info = who.length < 2 ? [list.length ? `📺 ${list.map(name).join('، ')}` : '', who.length ? `🎙 ${who[0]}` : ''].filter(Boolean)
    : [...list.map(c => `📺 ${name(c)}${com[c] ? ` 🎙 ${com[c]}` : ''}`), ...(m.cm?.length ? [`🎙 ${m.cm.join('، ')}`] : [])];
  let left = MAX - LINK - 1 - size([...head, ...tail].join('\n'));
  const rows = info.filter(r => { const n = size(r) + 1; if (n > left) return false; left -= n; return true; });
  return [...head, ...rows, ...tail, STORE].join('\n');
}
/** في وقت مكتوب في الجدول؟ عقب ما تخلص كل المباريات ما في داعي لسطر التوقيت */
export const timed = (d: Day, now: number) => d.M.some(m => st(m, d.raw.built, now) === 'up');
/** كلام المنشور مع جدول اليوم: التاريخ، ثم البطولات الأهم على قد المساحة، ثم رابط التطبيق */
export function dayText(d: Day, now = Date.now()) {
  const top = new Map<string, number>(); d.M.forEach(m => top.set(m.league, Math.max(top.get(m.league) ?? 0, m.power)));
  const head = `⚽ مباريات ${longDay(d.raw.date)}`, zone = timed(d, now) ? [`⏰ المواعيد ${tzName()}`] : [], tail = ['', '', '📲 حمّل جدول المباريات:'];
  let left = MAX - LINK - 1 - size([head, ...zone, ...tail].join('\n'));
  const L = [...top].sort((a, z) => z[1] - a[1]).map(([id]) => `🏆 ${d.raw.leagues[id].ar}`).slice(0, 5).filter(r => { const n = size(r) + 1; if (n > left) return false; left -= n; return true; });
  return [head, ...L, ...zone, ...tail, STORE].join('\n');
}
