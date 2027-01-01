import { Clock, dO, loc } from './time';

export type Team = { ar: string; logo?: string; color?: string; k: string[] };
export type League = { ar: string; logo?: string; cup?: number };
/** [الاسم، الشعار، خلفية غامقة، رقم القناة على كل جهاز، تطبيق المشاهدة] */
export type Channel = [string, string | 0, number, Record<string, number>, string | 0];
type RawMatch = {
  id: string; home: string; away: string; league: string; mins: number; status: string; score: [number, number] | null; pens?: [number, number] | null;
  /** دقيقة المباراة الجارية ووقت قراءتها بالثواني، والدقيقة 0 = استراحة */
  mn?: [number, number];
  channels: string[]; com?: Record<string, string>; cm?: string[]; v?: string; mv?: number | null; power: number;
  /** الأهداف: [الطرف، الاسم بالعربي أو فاضي، الدقيقة، n عادي أو p جزاء أو o عكسي] */
  gl?: [0 | 1, string, string, string][];
  /** رابط صفحة المباراة نفسها عند المنصة، لو نعرفه: اسم المنصة ← الرابط */
  w?: Record<string, string>;
};
export type Raw = {
  date: string; built: string; teams: Record<string, Team>; leagues: Record<string, League>; channels: Record<string, Channel>;
  providers: Record<string, [string, string]>; matches: RawMatch[];
  /** روابط المشاهدة الرسمية: اسم القناة أو شعار عائلتها ← [اسم المنصة، الرابط]. تيي من بياناتنا، فتتصلح بدون تحديث للتطبيق */
  watch?: Record<string, [string, string]>;
};
export type Match = RawMatch & { t: number; c: Clock };
export type Day = { raw: Raw; M: Match[]; ord: Match[]; H: Match[][] };
export type State = 'up' | 'live' | 'wait' | 'ft' | 'pst';

/** فريق يتابعه المستخدم أو من قائمة الاختيار */
export type Pick = { i: string; n: string; g?: string; c?: string; k: string[]; f?: string; l?: string; p?: number };
export type Fit = Record<string, [number, number, number]>;
export type TeamList = { t: string; s: string; c: Pick[] };
export type TeamsFile = { fit: Fit; dark?: string[]; sections: { id: string; t: string; lists: TeamList[] }[]; extra: Pick[]; nt: string[] };

/** المباريات القادمة لكل فريق (tools/next.py): M: [وقت البداية بالثواني، الأرض، الضيف، البطولة، 1 لو الوقت غير مؤكد]. T: خصوم ليسوا في teams.json. X: فرق ما نعرف جدولها البعيد */
export type NextFile = { built: string; L: Record<string, string>; T: Record<string, { n: string; f?: string }>; V?: string[]; M: [number, string, string, string, (0 | 1)?, number?][]; X: string[] };

/** نتيجة من سيرفر الأهداف أو من الإشعار نفسه: g كل الأهداف، أو add الهدف اللي في الإشعار بس، وmn الدقيقة مثل RawMatch */
export type Fresh = { s: [number, number]; at: number; mn?: RawMatch['mn']; g?: RawMatch['gl']; add?: Goals[number]; /** الأهداف اللي كانت عندنا قبل هالخبر */ old?: Goals };
type Goals = NonNullable<RawMatch['gl']>;
const count = (g: Goals, i: number) => g.filter(x => x[0] === i).length, min = (t: string) => t.split('+').reduce((a, x) => a + (Number(x) || 0), 0);
/** يزيد هدف الإشعار على القايمة. ولو هو نفسه موجود (بدون اسم، ودقيقته قريبة) يبدله وما يكرره */
function plus(g: Goals, a?: Goals[number]): Goals {
  if (!a) return g;
  const j = g.findIndex(x => x[0] === a[0] && (x[2] === a[2] || (!x[1] && Math.abs(min(x[2]) - min(a[2])) <= 2)));
  return j < 0 ? [...g, a] : g.map((x, k) => (k === j && a[1] ? a : x));
}
/** القايمة اللي تطابق النتيجة. وإذا ما في، أطول قايمة ما تزيد عنها: الهدافين ما يختفون لين يوصل الناقص */
function known(s: [number, number], ...gs: (Goals | undefined)[]): Goals | undefined {
  const c = gs.filter((g): g is Goals => !!g?.length && count(g, 0) <= s[0] && count(g, 1) <= s[1]);
  return c.find(g => g.length === s[0] + s[1]) ?? c.sort((a, b) => b.length - a.length)[0];
}
const lists = (f: Fresh, page: Goals = []) => [f.g, plus(f.old ?? [], f.add), plus((f.old ?? []).reduce(plus, page), f.add), plus(page, f.add), f.add && [f.add], page, f.old];
/** خبر يديد (إشعار أو السيرفر) فوق اللي قبله: ما ننسى الأهداف اللي نعرفها. والهدف يعني ما في استراحة، فما ناخذ دقيقة قديمة */
export const after = (o: Fresh | undefined, f: Fresh): Fresh => ({ ...f, mn: f.mn ?? (f.add ? undefined : o?.mn), old: o && known(o.s, ...lists(o)) });
/** أي شوط: 1 الأول، 2 استراحة، 3 الثاني وما بعده */
const half = (mn?: RawMatch['mn']) => (!mn ? 0 : !mn[0] ? 2 : mn[0] <= 45 ? 1 : 3);
/** بيانات الصفحة تتأخر كم دقيقة عن الإشعار. الأحدث يغلب، ونعطي الصفحة دقيقة ونص زيادة عشان ما ترجع النتيجة لورا لحظة */
export function fresh(raw: Raw, F: Record<string, Fresh>): Raw {
  const old = (m: RawMatch, f: Fresh) => {
    if (m.status === 'FT' || m.status === 'PST') return false;
    const read = m.mn ? m.mn[1] * 1e3 : Date.parse(raw.built), n = m.score ? m.score[0] + m.score[1] : 0;
    return f.at >= read || (f.at + 9e4 > read && f.s[0] + f.s[1] >= n);
  };
  if (!raw.matches.some(m => F[m.id] && old(m, F[m.id]))) return raw;
  return { ...raw, matches: raw.matches.map(m => { const f = F[m.id]; return f && old(m, f) ? { ...m, status: 'LIVE', score: f.s, /* نفس الشوط: نتم على عداد الصفحة عشان ما تنط الدقيقة */ mn: f.mn && half(f.mn) !== half(m.mn) ? f.mn : m.mn, gl: known(f.s, ...lists(f, m.gl)) } : m; }) };
}

export function load(raw: Raw): Day {
  const b = dO(raw.date).getTime() - 4 * 36e5;
  const M = raw.matches.filter(m => raw.teams[m.home] && raw.teams[m.away] && raw.leagues[m.league])
    .map(m => { const t = b + m.mins * 6e4; return { ...m, t, c: loc(t) }; });
  const H: Match[][] = Array.from({ length: 12 }, () => []);
  M.forEach(m => H[m.c.h % 12].push(m));
  H.forEach(g => g.sort((a, z) => z.power - a.power || a.t - z.t));
  return { raw, M, H, ord: [...M].sort((a, z) => a.t - z.t || z.power - a.power) };
}
/** up لم تبدأ، live جارية، wait انتهى وقتها والنتيجة النهائية ما وصلت، ft انتهت، pst مؤجلة (نفس قاعدة الصفحة) */
export function st(m: Match, built: string, now = Date.now()): State {
  if (m.status === 'PST') return 'pst';
  if (m.status === 'FT') return 'ft';
  const e = now - m.t, on = m.status === 'LIVE';
  if (e < 0) return 'up';
  return e < (on ? 165 : 125) * 6e4 && now - Date.parse(built) < (on ? 80 : 1e5) * 6e4 ? 'live' : 'wait';
}
/** الدقيقة الحين: نكمل العد من آخر قراءة، ونوقف عند نهاية الشوط (45+). قراءة قديمة = فاضي، وما نخمّن */
export function minute(m: Match, now = Date.now()) {
  if (!m.mn) return '';
  const [b, at] = m.mn, e = Math.max(0, Math.floor((now / 1e3 - at) / 60));
  if (e > 15) return '';
  if (!b) return 'استراحة';
  const end = b <= 45 ? 45 : b <= 90 ? 90 : b <= 105 ? 105 : 120;
  return `\u200E${b + e > end ? end + '+' : `${b + e}'`}\u200E`;
}
export const word = (m: Match, s: State) => (s === 'ft' ? (m.pens ? 'بركلات الترجيح' : 'انتهت') : s === 'live' ? minute(m) || 'مباشر' : s === 'wait' ? 'بانتظار النتيجة' : s === 'pst' ? 'مؤجلة' : '');
export const shown = (m: Match, s: State) => (s === 'ft' || s === 'live') && !!m.score;
/** هدافو كل طرف بالترتيب، واللاعب مرة وحدة بكل دقايقه. عددهم لازم يطابق النتيجة، وإلا ما نعرضهم. إلا والمباراة شغالة: نعرض اللي نعرفه لين يوصل الناقص */
export function scorers(m: Match, s: State) {
  const g = m.gl ?? [], sc = m.score, miss = sc ? [0, 1].map(i => sc[i] - count(g, i)) : [];
  if (!g.length || !shown(m, s) || miss.some(x => x < 0 || (x && s !== 'live'))) return null;
  return [0, 1].map(i => {
    const out: { n: string; t: string[] }[] = [];
    g.filter(x => x[0] === i).forEach(([, a, t, k]) => {
      const w = (a || 'هدف') + (k === 'p' ? ' (جزاء)' : k === 'o' ? ' (عكسي)' : ''), o = a ? out.find(y => y.n === w) : undefined;
      if (o) o.t.push(t); else out.push({ n: w, t: [t] });
    });
    return out;
  });
}
export function until(m: Match, now = Date.now()) {
  const x = Math.ceil((m.t - now) / 6e4), h = Math.floor(x / 60);
  return x >= 1440 ? '' : h ? `باقي ${h} س${x % 60 ? ` ${x % 60} د` : ''}` : `باقي ${x} د`;
}
/** خلصت كل مباريات اليوم؟ اللي تتأخر نتيجتها أكثر من 4 ساعات ما نترياها */
export const over = (d: Day, now = Date.now()) => d.M.every(m => { const s = st(m, d.raw.built, now); return s === 'ft' || s === 'pst' || (s === 'wait' && now - m.t > 4 * 36e5); });
export function chs(m: Match, raw: Raw) {
  const seen = new Set<string>();
  return m.channels.filter(c => { const x = raw.channels[c]; if (!x || seen.has(x[0])) return false; seen.add(x[0]); return true; });
}

/** سطور القنوات: كل قناة وجنبها معلقها، والي بدون معلق تحت ثنتين ثنتين. عقب المباراة ما نعرضها */
export function rows(m: Match, d: Day, s: State) {
  const list = s === 'ft' ? [] : chs(m, d.raw).filter(c => c !== 'na'), n = list.length, com = m.com ?? {}, all = s === 'ft' ? [] : [...new Set([...list.map(c => com[c]), ...(m.cm ?? [])].filter(Boolean))] as string[];
  // معلق واحد على كل القنوات، أو ما نعرف قناته: القنوات فوق بعض والاسم جنبها كلها
  const joint = all.length > 0 && (!!m.cm?.length || (n > 1 && list.every(c => com[c] === all[0]))), named = joint ? [] : list.filter(c => com[c]), left = joint ? [] : list.filter(c => !com[c]);
  // قناة وحدة بدون معلق: سطر في نفس العمود
  const own = named.length && left.length === 1 ? [...named, ...left] : named, rest = own === named ? left : [], tail = Array.from({ length: Math.ceil(rest.length / 2) }, (_, i) => rest.slice(i * 2, i * 2 + 2));
  return { list, n, com, all, joint, own, tail, R: joint ? Math.max(n, all.length) : own.length + tail.length || (s === 'up' ? 1 : 0) };
}

/** هل هذا طرف المباراة هو الفريق المختار؟ المنتخبات تطابق بطولات المنتخبات فقط، والأندية غيرها */
export function same(p: Pick, side: string, m: Match, raw: Raw, nt: string[]) {
  const T = raw.teams[side];
  if (p.i.startsWith('nt:') !== nt.includes(m.league)) return false;
  return p.i === side || p.k.includes(side) || T.k.some(k => p.k.includes(k));
}
export const mine = (picks: Pick[], m: Match, raw: Raw, nt: string[]) => picks.filter(p => same(p, m.home, m, raw, nt) || same(p, m.away, m, raw, nt));

/** أقرب مباراة لفريقك (أو الجارية)، وإلا أقرب مباراة بتنلعب، وإلا أكبر مباراة في اليوم */
export function best(d: Day, picks: Pick[], nt: string[], now = Date.now()): { m?: Match; my: boolean } {
  const S = (m: Match) => st(m, d.raw.built, now);
  const own = picks.length ? d.ord.filter(m => mine(picks, m, d.raw, nt).length) : [];
  const my = own.find(m => S(m) === 'live') ?? own.find(m => S(m) === 'up');
  if (my) return { m: my, my: true };
  const up = d.ord.find(m => S(m) === 'up') ?? d.ord.find(m => S(m) === 'live');
  return { m: up ?? [...d.M].sort((a, z) => z.power - a.power || a.t - z.t)[0], my: false };
}

/** وين تنشاف المباراة عند صاحب الجهاز. نقول المتوفر المؤكد من بياناتنا بس: رقم القناة على الجهاز، أو قنوات beIN على جهازها، أو تطبيق القناة. وغير جذي ما نقول شي */
export function where(m: Match, raw: Raw, prov: string): { ok: boolean; t: string } | null {
  const L = chs(m, raw).filter(c => c !== 'na').map(c => raw.channels[c]), P = raw.providers[prov];
  if (!P || !L.length) return null;
  const has = prov === 'app' ? [] : L.filter(x => x[3][prov] || (prov === 'bein' && x[1] === 'bein'));
  if (has.length && has.length < L.length) return { ok: true, t: `${has.map(x => x[0]).join(' و')} متوفرة على جهازك` };
  if (has.length) {
    const t = L.length === 1 ? 'القناة متوفرة' : L.length === 2 ? 'القناتان متوفرتان' : 'القنوات متوفرة';
    return { ok: true, t: `${t} على ${P[0]}` };
  }
  const apps = [...new Set(L.filter(x => x[4] && x[4] !== x[0]).map(x => x[4] as string))];
  return apps.length ? { ok: prov === 'app', t: `${apps.length > 1 ? 'المشاهدة عبر تطبيقات' : 'المشاهدة عبر تطبيق'} ${apps.join(' و')}` } : null;
}

/** رابط مشاهدة القناة الرسمي [اسم المنصة، الرابط]، قبل المباراة ووقتها بس. ما نعرفه = القناة ما تنضغط */
export function watch(c: string, m: Match, raw: Raw, s: State): [string, string] | undefined {
  const ch = raw.channels[c], W = raw.watch, x = W && ch && (s === 'up' || s === 'live') ? W[ch[0]] ?? (ch[1] ? W[ch[1]] : undefined) : undefined, url = x && (m.w?.[x[0]] ?? x[1]);
  return x && url && /^https:/.test(url) ? [x[0], url] : undefined;
}

/** القنوات كعائلات: أبوظبي الرياضية 1 و2 = قناة وحدة في «قنواتي» */
const FAM: Record<string, string> = { adsp: 'أبوظبي الرياضية', dxbs: 'دبي الرياضية', bein: 'beIN SPORTS', thm: 'ثمانية', shd: 'شاهد', mbca: 'MBC Action', ons: 'ON Sport', kas: 'الكأس' };
export const famOf = (x: Channel) => (x[1] && FAM[x[1]] ? x[1] : x[0]);
export function families(raw: Raw) {
  const out: { id: string; n: string; logo: string | 0; dark: number }[] = [];
  const add = (id: string, n: string, logo: string | 0, dark: number) => { if (!out.some(o => o.id === id)) out.push({ id, n, logo, dark }); };
  const all = Object.entries(raw.channels).filter(([k]) => k !== 'na').map(([, v]) => v);
  Object.keys(FAM).forEach(f => { const x = all.find(v => v[1] === f); if (x) add(f, FAM[f], f, x[2]); });
  all.forEach(x => add(famOf(x), x[0], x[1], x[2]));
  return out;
}
export const onMine = (m: Match, raw: Raw, fams: string[]) => m.channels.some(c => raw.channels[c] && fams.includes(famOf(raw.channels[c])));

/** مجموعات الجدول: الوقت ثم البطولة */
export function groups(ord: Match[]) {
  const by = new Map<number, Map<string, Match[]>>();
  ord.forEach(m => { const g = by.get(m.t) ?? new Map<string, Match[]>(); by.set(m.t, g); g.set(m.league, [...(g.get(m.league) ?? []), m]); });
  return [...by].map(([t, g]) => ({ t, n: [...g.values()].flat().length, c: [...g.values()][0][0].c, live: [...g.values()].flat(), L: [...g].map(([id, x]) => ({ id, x })) }));
}
/** كل مباريات البطاقة على نفس القنوات؟ */
export const sameCh = (x: Match[]) => x.every(m => m.channels.length === x[0].channels.length && m.channels.every(c => x[0].channels.includes(c)));

const norm = (s: string) => s.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').trim();
export type Found = Pick & { l: string };
export const allTeams = (f: TeamsFile): Found[] => [...f.sections.flatMap(s => s.lists.flatMap(l => l.c.map(c => ({ ...c, l: s.id === 'nt' ? 'منتخب' : l.s })))), ...f.extra.map(e => ({ ...e, l: e.l ?? '' }))];
/** البحث في كل القوائم: اللي يبدأ اسمه بالكلمة أول */
export function search(f: TeamsFile, q: string): Found[] {
  const x = norm(q);
  if (!x) return [];
  const bare = (n: string) => norm(n).replace(/^ال/, '');
  return allTeams(f).map(t => { const n = norm(t.n), b = bare(t.n), y = x.replace(/^ال/, '') || x; return { t, r: n === x ? 0 : n.startsWith(x) || b.startsWith(y) ? 1 : n.includes(x) ? 2 : 9 }; })
    .filter(o => o.r < 9).sort((a, z) => a.r - z.r).map(o => o.t).slice(0, 40);
}
/** مباريات الفريق القريبة من أيام الجدول (بقنواتها)، ثم البعيدة. الفريق ما يلعب مرتين في يوم ونص، فالبعيدة القريبة من مباراة في الجدول هي نفسها */
export function coming(t: Pick, days: Day[], f: NextFile | null, nt: string[], now = Date.now()) {
  const own = days.flatMap(d => d.ord.filter(m => same(t, m.home, m, d.raw, nt) || same(t, m.away, m, d.raw, nt)).map(m => ({ m, d })));
  const far = (f?.M ?? []).filter(([s, a, b]) => (a === t.i || b === t.i) && s * 1e3 > now && !own.some(({ m }) => Math.abs(m.t - s * 1e3) < 36 * 36e5))
    .map(([s, a, b, l, x, v]) => ({ t: s * 1e3, opp: a === t.i ? b : a, l: f!.L[l] ?? '', sure: !x, v: v === undefined ? '' : f!.V?.[v] ?? '' }));
  return { near: own.filter(({ m, d }) => ['up', 'live', 'wait'].includes(st(m, d.raw.built, now))), far };
}
