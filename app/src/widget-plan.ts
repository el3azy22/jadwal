import { CRESTS } from './config';
import { chs, Day, Match, mine } from './model';
import type { Settings } from './store';
import { DAYS, dO, hm, per } from './time';

export type WProps = { id: string; home: string; away: string; hi: string; ai: string; hc: string; ac: string; league: string; time: string; sub: string; ch: string; on: boolean };
export const EMPTY: WProps = { id: '', home: '', away: '', hi: '', ai: '', hc: '', ac: '', league: '', time: '', sub: '', ch: '', on: false };
const LEN = 115 * 6e4;

/** أي مباراة تظهر في كل وقت: مباراة فريقك أول، وإلا أقرب مباراة. الودجت يتنقل بروحه بدون فتح التطبيق */
export function timeline(s: Settings, days: Day[], nt: string[], now = Date.now()): { at: number; d: Day | null; m: Match | null; on: boolean }[] {
  const all = days.flatMap(d => d.ord.map(m => ({ d, m }))).filter((x, i, a) => x.m.status !== 'PST' && x.m.status !== 'FT' && x.m.t + LEN > now && a.findIndex(y => y.m.id === x.m.id) === i).sort((a, b) => a.m.t - b.m.t || b.m.power - a.m.power);
  const own = all.filter(x => mine(s.teams, x.m, x.d.raw, nt).length);
  const at = (t: number) => own.find(x => x.m.t <= t && t < x.m.t + LEN) ?? own.find(x => x.m.t > t) ?? all.find(x => x.m.t > t) ?? all.find(x => t < x.m.t + LEN);
  const out: { at: number; d: Day | null; m: Match | null; on: boolean }[] = [];
  [...new Set([now, ...all.flatMap(x => [x.m.t, x.m.t + LEN])])].filter(t => t >= now).sort((a, b) => a - b).forEach(t => {
    const x = at(t), on = !!x && x.m.t <= t, p = out[out.length - 1];
    if (!p || p.m?.id !== x?.m.id || p.on !== on) out.push({ at: t, d: x?.d ?? null, m: x?.m ?? null, on });
  });
  return out.slice(0, 40);
}
export function props(d: Day, m: Match, on: boolean, img: (logo?: string) => string): WProps {
  const T = d.raw.teams, c = chs(m, d.raw).find(x => x !== 'na');
  return { id: m.id, home: T[m.home].ar, away: T[m.away].ar, hi: img(T[m.home].logo), ai: img(T[m.away].logo), hc: CRESTS ? '' : T[m.home].color || '#15607F', ac: CRESTS ? '' : T[m.away].color || '#15607F', league: d.raw.leagues[m.league].ar, time: hm(m.c), sub: on ? 'بدأت' : `${DAYS[dO(m.c.d).getUTCDay()]} ${per(m.c)}`, ch: c ? d.raw.channels[c][0] : '', on };
}
