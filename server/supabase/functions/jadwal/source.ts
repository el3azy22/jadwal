/** مصدر الأهداف. عشان نبدل المصدر: دالة ثانية ترجع نفس الشكل (Fixture في core.ts)، ونمررها في index.ts. الباقي ما يتغير. */
import { type Fixture, type Ours, pair, type Team } from './core.ts';
/** count ينادى قبل كل طلب: يعد ويوقف عند حد الباقة */
export type SourceEnv = {
  fetch: typeof fetch; key: string; count: () => Promise<void>; now: () => number;
  /** ذاكرة صغيرة في القاعدة */
  get: <T>(k: string) => Promise<T | undefined>; put: (k: string, v: unknown) => Promise<unknown>;
};
export type Man = { i: 0 | 1; id: number; name: string; num: number | null };
export type Source = {
  /** أكثر طلبات نسمح فيها في اليوم */
  max: number;
  /** كل كم ملي ثانية نسأل. بدونها: كل لفة */
  every?: number;
  /** كم مرة نأكد قبل «إلغاء هدف» (step في core.ts) */
  hold?: number;
  /** المباريات الجارية الحين. want الجارية من جدولنا، وall كل مباريات اليوم. events اختياري: لو ناقص نسأل byId عند تغير النتيجة */
  live: (want: Ours[], all: Ours[], T: Record<string, Team>) => Promise<Fixture[]>;
  /** مباريات بأرقامها مع أحداثها */
  byId: (ids: number[]) => Promise<Fixture[]>;
  /** لاعبين المباراة من التشكيلة: رقمه عندهم، اسمه المختصر المشهور، رقم قميصه، وطرفه. أسماء الأحداث كاملة وما نعرفها دايماً */
  squad?: (id: number) => Promise<Man[]>;
  /** طلب واحد كما هو، عشان نفحص تغطية المصدر من القاعدة */
  probe?: (path: string) => Promise<unknown>;
};

export function apiFootball(e: SourceEnv): Source {
  async function get(q: string): Promise<Fixture[]> {
    await e.count();
    const r = await e.fetch('https://v3.football.api-sports.io/fixtures?' + q, { headers: { 'x-apisports-key': e.key }, signal: AbortSignal.timeout(10000) }), j = await r.json();
    if (!r.ok || (j.errors && Object.keys(j.errors).length)) throw new Error('api ' + r.status + ' ' + JSON.stringify(j.errors ?? '').slice(0, 200));
    return j.response;
  }
  return {
    max: 7200, // الباقة 7500 طلب في اليوم
    live: () => get('live=all'),
    byId: async ids => { const out: Fixture[] = []; for (let i = 0; i < ids.length; i += 20) out.push(...(await get('ids=' + ids.slice(i, i + 20).join('-')))); return out; },
  };
}

type HEvent = { team: { id: number }; time: string; type: string; player?: string | null; playerId?: number | null };
type HMatch = {
  id: number; date: string; country?: { name?: string }; league: { id: number }; homeTeam: { id: number; name: string }; awayTeam: { id: number; name: string };
  state: { description: string; clock?: number | null; score?: { current?: string | null } | null }; events?: HEvent[];
};
/** الموقوفة والمتقطعة INT ومب SUSP: ممكن ترد وتكمل، فنتم نتابعها */
const STATE: Record<string, string> = {
  'to be announced': 'TBD', 'not started': 'NS', 'first half': '1H', 'half time': 'HT', 'second half': '2H', 'extra time': 'ET', 'break time': 'BT', penalties: 'P', 'in progress': 'LIVE', suspended: 'INT', interrupted: 'INT',
  finished: 'FT', 'finished after penalties': 'PEN', 'finished after extra time': 'AET', postponed: 'PST', cancelled: 'CANC', abandoned: 'ABD', awarded: 'AWD',
};
const DETAIL: Record<string, string> = { Goal: 'Normal Goal', 'Own Goal': 'Own Goal', Penalty: 'Penalty' };

/** أسماء عندهم ما تشبه أسماء جدولنا (الاسم@البلد ← اسم الفريق عندنا). من مقارنة 24 إلى 28 ديسمبر 2026 */
const ALIAS: Record<string, string> = {
  'UTS Rabat@Morocco': 'Union Touarga', 'Difaa El Jadida@Morocco': 'Difaa El Jadidi', 'El Mokawloon@Egypt': 'Arab Contractors',
  'Al Jazeera@Jordan': 'Jazeera Amman', 'Al Arabi@Jordan': 'Arabi Irbid', 'Al Faisaly@Jordan': 'Faisaly Amman', "Al Buqa'a@Jordan": 'Buqaa',
  // من مقارنة أسماء أسبوع كامل، 2 يناير 2027: هالمباريات ما كانت تنربط
  'Oued Akbou@Algeria': 'Olympique Akbou', 'ES Tunis@Tunisia': 'Esperance Tunis', 'Club Athlétique Bizertin@Tunisia': 'CA Bizertin', 'Étoile du Sahel@Tunisia': 'Etoile Sahel', 'US Monastirienne@Tunisia': 'Monastir', 'ES Hammam-Sousse@Tunisia': 'Hamam-Sousse',
  'Ittihad Tanger@Morocco': 'IR Tanger', 'CODM Meknès@Morocco': 'COD Meknes', 'Maghreb de Fès@Morocco': 'Maghreb Fez', 'CR Khemis Zemamra@Morocco': 'Renaissance Zemamra',
  'Ghazl El Mehalla@Egypt': 'Ghazl El Mahallah', 'El Geish@Egypt': 'El Gaish', 'Abu Qair Semad@Egypt': 'Abu Qir Semad', 'Olympic El Qanah@Egypt': 'Qanah',
  'Al-Qadisiyah@Saudi Arabia': 'Al Qadsiah', 'Al Khaleej Saihat@Saudi Arabia': 'Al Khaleej', 'Al-Ahli Saudi@Saudi Arabia': 'Al Ahli', 'Al-Hilal Saudi@Saudi Arabia': 'Al Hilal', 'Al Akhdoud@Saudi Arabia': 'Al Okhdood', 'Al Bukayriyah@Saudi Arabia': 'Al Bukiryah', 'Hetten FC@Saudi Arabia': 'Hottain',
  'Al Kharaitiyat@Qatar': 'Al Kharitiyath', 'Al Musannah@Oman': 'Al Msnaa', 'Smail@Oman': 'Al Samail', 'Al Karama@Syria': 'Al Karamah', 'Al Ittihad@Syria': 'Al Ittihad Aleppo',
  'Al Khaleej@United Arab Emirates': 'Khorfakkan', 'Baniyas SC@United Arab Emirates': 'Bani Yas', 'City@United Arab Emirates': 'Dubai City',
  'Estac Troyes@France': 'Troyes', 'Rennes FC@France': 'Stade Rennais', 'Heart of Midlothian@Scotland': 'Hearts',
};
/** من شكل Highlightly إلى شكلنا. null = بدأت وما عندهم نتيجة: لو حسبناها 0-0 بنرسل «إلغاء هدف» بالغلط */
export function fromHighlightly(m: HMatch): Fixture | null {
  const short = STATE[m.state.description.toLowerCase()] ?? '', sc = /^\s*(\d+)\s*-\s*(\d+)/.exec(m.state.score?.current ?? '');
  if (!short || (!sc && short !== 'NS' && short !== 'TBD' && short !== 'PST' && short !== 'CANC')) return null;
  const country = m.country?.name ?? '', name = (n: string) => ALIAS[`${n}@${country}`] ?? n;
  return {
    fixture: { id: m.id, date: m.date.replace(/"/g, ''), status: { short, elapsed: m.state.clock || null } },
    league: { country },
    // أرقام الفرق بالسالب: مفاتيح فرقنا فيها أرقام مصدر ثاني، وتشابه رقمين يربط فريق غلط
    teams: { home: { id: -m.homeTeam.id, name: name(m.homeTeam.name) }, away: { id: -m.awayTeam.id, name: name(m.awayTeam.name) } },
    goals: { home: sc ? +sc[1] : null, away: sc ? +sc[2] : null },
    events: m.events?.filter(e => DETAIL[e.type]).map(e => {
      const [a, b] = e.time.split('+');
      return { time: { elapsed: parseInt(a) || 0, extra: parseInt(b) || null }, team: { id: -e.team.id }, player: { id: e.playerId || null, name: e.player || null }, type: 'Goal', detail: DETAIL[e.type], comments: null };
    }),
  };
}

type Seen = { at: number; pages: number; m: Record<string, number> };
export function highlightly(e: SourceEnv): Source {
  async function get(path: string) {
    await e.count();
    const r = await e.fetch('https://soccer.highlightly.net' + path, { headers: { 'x-rapidapi-key': e.key }, redirect: 'error', signal: AbortSignal.timeout(10000) }), text = await r.text();
    return { ok: r.ok, status: r.status, left: r.headers.get('x-ratelimit-requests-remaining'), text };
  }
  async function data(path: string) {
    const r = await get(path);
    if (!r.ok) throw new Error('api ' + r.status + ' ' + r.text.slice(0, 200));
    return JSON.parse(r.text);
  }
  const page = (date: string, more: string) => data(`/matches?date=${date}&timezone=Asia/Dubai&limit=100${more}`) as Promise<{ data: HMatch[]; pagination?: { totalCount?: number } }>;
  async function whole(date: string) {
    const out: HMatch[] = [];
    for (let i = 0; i < 20; i++) {
      const r = await page(date, '&offset=' + i * 100); out.push(...r.data);
      if (r.data.length < 100 || out.length >= (r.pagination?.totalCount ?? Infinity)) break;
    }
    return out;
  }
  const shape = (l: HMatch[]) => l.map(fromHighlightly).filter(f => f !== null);
  const dubai = (t: number) => new Date(t + 4 * 36e5).toISOString().slice(0, 10);
  return {
    max: 7200, every: 60000, hold: 4, // الباقة المدفوعة 7500 طلب في اليوم، والمصدر يتحدث كل دقيقة. ونتيجته أحياناً تنقص هدف كم دقيقة وترد (شفناها في مباراة في مالي 28 ديسمبر 2026)
    async live(want, all, T) {
      const out: Fixture[] = [];
      for (const d of new Set(want.map(m => dubai(m.t)))) {
        const mine = want.filter(m => dubai(m.t) === d), key = 'hl:' + d;
        let seen = await e.get<Seen>(key);
        // قائمة اليوم كلها مرة، نعرف منها دوري كل مباراة عندنا. ونعيدها كل ساعة لو في مباراة جارية ما لقيناها
        if (!seen || (e.now() - seen.at > 36e5 && mine.some(m => !seen!.m[m.id]))) {
          const list = await whole(d), ours = all.filter(m => dubai(m.t) === d);
          seen = { at: e.now(), pages: Math.max(1, Math.ceil(list.length / 100)), m: { ...seen?.m } };
          for (const x of list) { const f = fromHighlightly(x), o = f && pair(f, ours, T); if (o) seen.m[o.id] = x.league.id; }
          await e.put(key, seen); out.push(...shape(list)); continue;
        }
        const leagues = [...new Set(mine.map(m => seen!.m[m.id]).filter(Boolean))];
        if (leagues.length > seen.pages) out.push(...shape(await whole(d)));
        else for (const l of leagues) out.push(...shape((await page(d, '&leagueId=' + l)).data));
      }
      return out;
    },
    async byId(ids) { const out: HMatch[] = []; for (const id of ids) { const r = await data('/matches/' + id); out.push(...(Array.isArray(r) ? r : [r])); } return shape(out); },
    async squad(id) {
      type P = { id: number | null; name: string; number: number | null }; type S = { initialLineup?: P[][]; substitutes?: P[] };
      const r = await data('/lineups/' + id) as { homeTeam?: S; awayTeam?: S };
      return ([r.homeTeam, r.awayTeam] as (S | undefined)[]).flatMap((s, i) => [...(s?.initialLineup ?? []).flat(), ...(s?.substitutes ?? [])].filter(p => p?.id && p.name).map(p => ({ i: i as 0 | 1, id: p.id!, name: p.name, num: p.number })));
    },
    probe: get,
  };
}
