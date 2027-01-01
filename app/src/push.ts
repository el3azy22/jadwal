import { pushToken, titleLeft } from './notify';
import { get, put, Settings } from './store';

type Last = { url: string; token: string; body: string; at: number };
/** اللي يحتاجه السيرفر عشان يرسل هدف: فرقك وأجراس المباريات بس. n| للمنتخبات وc| للأندية، نفس قاعدة same() */
export function wanted(s: Settings) {
  const keys = s.teams.filter(t => !t.off).flatMap(t => [t.i, ...t.k].map(k => (t.i.startsWith('nt:') ? 'n|' : 'c|') + k));
  const ids = (on: boolean) => Object.entries(s.bells).filter(([, v]) => v > 0 === on).map(([k]) => k).sort().slice(-80);
  return s.goals ? { keys: [...new Set(keys)].sort(), on: ids(true), off: ids(false) } : { keys: [], on: [], off: [] };
}
let chain: Promise<unknown> = Promise.resolve();
/** pic: هالنسخة فيها صورة الهدف عند الضغط المطول. flat: لغة الجهاز مب من اليمين. يسجل الجهاز يوم تتغير اختياراتك، ومرة كل أسبوع. لو سكرت تنبيه الأهداف أو منعت الإشعارات ينمسح من السيرفر */
export function register(url: string, s: Settings, ok: boolean) {
  chain = chain.then(async () => {
    const last = await get<Last>('push:last'), w = wanted(s), none = !ok || (!w.keys.length && !w.on.length);
    if (!url || (none && !last)) return;
    const send = (token: string, b: object) => fetch(`${url}/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, ...b }) }).then(r => { if (!r.ok) throw new Error('push ' + r.status); });
    if (none) { await send(last!.token, { keys: [], on: [], off: [] }); await put('push:last', null); return; }
    const token = await pushToken(), reg = { ...w, pic: true, flat: titleLeft() }, body = JSON.stringify(reg);
    if (!token || (last && last.url === url && last.token === token && last.body === body && Date.now() - last.at < 7 * 864e5)) return;
    await send(token, reg);
    await put('push:last', { url, token, body, at: Date.now() });
  }).catch(e => console.warn('push', e));
  return chain;
}
