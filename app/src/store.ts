import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE } from './config';
import { Fresh, NextFile, Pick, Raw, TeamsFile } from './model';
import { setZone } from './time';

export type Settings = {
  prov?: string; tz: string; teams: (Pick & { off?: boolean })[]; chans: string[]; onlyMine: boolean;
  remind: boolean; lead: 10 | 30 | 60; ch: boolean; com: boolean; goals: boolean;
  /** جرس كل مباراة: 1 ذكّرني، 2 ذكّرني عند البداية (الوقت المختار فات)، 0 لا تذكرني */
  bells: Record<string, 0 | 1 | 2>; onb: boolean;
};
export const DEF: Settings = { tz: '', teams: [], chans: [], onlyMine: false, remind: true, lead: 30, ch: true, com: true, goals: true, bells: {}, onb: false };

export const get = async <T,>(k: string): Promise<T | null> => { try { const v = await AsyncStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } };
export const put = (k: string, v: unknown) => AsyncStorage.setItem(k, JSON.stringify(v)).catch(() => {});

export async function readSettings(): Promise<Settings> {
  const s = { ...DEF, ...(await get<Partial<Settings>>('settings')) };
  setZone(s.tz);
  return s;
}
export const writeSettings = (s: Settings) => put('settings', s);

async function fetchJson<T>(f: string): Promise<T> {
  const ac = new AbortController(), id = setTimeout(() => ac.abort(), 12000);
  try {
    const r = await fetch(`${BASE}data/${f}?t=${Math.floor(Date.now() / 6e4)}`, { signal: ac.signal, cache: 'no-store' });
    if (!r.ok) throw new Error(f + ' ' + r.status);
    return await r.json();
  } finally { clearTimeout(id); }
}
/** يوم كامل: من الموقع، وبدون إنترنت آخر نسخة محفوظة */
export async function fetchDay(d: string, today: string): Promise<{ raw: Raw; off: boolean } | null> {
  const key = 'day:' + d;
  try {
    let raw: Raw | null = null;
    if (d === today) { raw = await fetchJson<Raw>('today.json'); if (raw.date !== d) raw = null; }
    raw ??= await fetchJson<Raw>(`day_${d}.json`);
    put(key, raw);
    return { raw, off: false };
  } catch {
    const raw = await get<Raw>(key);
    return raw ? { raw, off: true } : null;
  }
}
export async function dropOldDays(keep: string[]) {
  try { const ks = (await AsyncStorage.getAllKeys()).filter(k => k.startsWith('day:') && !keep.includes(k.slice(4))); if (ks.length) await AsyncStorage.multiRemove(ks); } catch {}
}
export async function fetchTeams(): Promise<TeamsFile | null> {
  try { const f = await fetchJson<TeamsFile>('teams.json'); put('teams', f); return f; } catch { return get<TeamsFile>('teams'); }
}
/** عنوان سيرفر الأهداف. فاضي = الخاصية مغلقة وما يظهر منها شي */
export async function fetchPush(): Promise<string> {
  try { const u = (await fetchJson<{ url?: string }>('push.json')).url ?? ''; put('push:url', u); return u; } catch { return (await get<string>('push:url')) ?? ''; }
}
/** النتائج والهدافين من سيرفر الأهداف على طول. نسألها بس عقب إشعار هدف */
export async function fetchGoals(url: string): Promise<Record<string, Fresh> | null> {
  const ac = new AbortController(), id = setTimeout(() => ac.abort(), 8000);
  try {
    const r = await fetch(`${url}/goals?t=${Date.now()}`, { /* بدون t يرجع لنا الآيفون جواب محفوظ من 20 ثانية */ signal: ac.signal }); if (!r.ok) return null;
    return Object.fromEntries(Object.entries((await r.json()) as Record<string, Fresh>).filter(([, v]) => Array.isArray(v?.s) && v.at > 0));
  } catch { return null; } finally { clearTimeout(id); }
}
export async function fetchNext(): Promise<NextFile | null> {
  try { const f = await fetchJson<NextFile>('next.json'); put('next', f); return f; } catch { return get<NextFile>('next'); }
}
export const cachedTeams = () => get<TeamsFile>('teams');
/** لو تحدّثت مفاتيح فريق في القائمة، يتحدث عند اللي يتابعه */
export function refreshPicks(s: Settings, f: TeamsFile): Settings {
  const all = new Map([...f.sections.flatMap(x => x.lists.flatMap(l => l.c)), ...f.extra].map(t => [t.i, t]));
  return { ...s, teams: s.teams.map(t => { const n = all.get(t.i); return n ? { ...n, off: t.off } : t; }) };
}
