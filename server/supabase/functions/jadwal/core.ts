/** منطق الأهداف بدون شبكة ولا قاعدة بيانات، عشان ينختبر بروحه (server/test). */
export type Side = 0 | 1;
/** هدف: i الطرف، p الاسم كما في المصدر، a الاسم بالعربي أو ""، t الدقيقة، k نوعه: n عادي، p ركلة جزاء، o عكسي */
export type Goal = { i: Side; p: string; a: string; t: string; k: 'n' | 'p' | 'o' };
export type Pend = { i: Side; n: number; cid: string; at: number };
export type State = { m: string; fid: number; s: [number, number]; g: Goal[]; at: number; rev: number; down: number; pend: Pend[]; done: boolean; /** متى أول مرة رجعت النتيجة أقل */ low?: number; /** الشوط: 1 الأول، 2 الاستراحة، 3 الثاني */ h?: number; /** [الدقيقة، وقت القراءة بالثواني]، والدقيقة 0 = استراحة. نفس شكل mn في بيانات الصفحة */ mn?: [number, number] | null };
/** pic: للأجهزة اللي تعرض صورة عند الضغط المطول. نصها النتيجة بس، والهداف في الصورة. إلغاء الهدف بدونها */
export type Push = { cid: string; title: string; body: string; sound: boolean; pic?: { body: string; data: Record<string, unknown> } };
export type Ours = { id: string; home: string; away: string; league: string; t: number };
export type Team = { ar: string; k: string[]; logo?: string | null };
/** لاعبين كل فريق: [اسمه باللاتيني، اسمه المشهور بالعربي، رقم قميصه] */
export type Names = Record<string, [string, string, number?][]>;
type Ev = { time: { elapsed: number; extra: number | null }; team: { id: number }; player: { id: number | null; name: string | null }; type: string; detail: string; comments: string | null };
export type Fixture = {
  fixture: { id: number; date: string; status: { short: string; elapsed: number | null; extra?: number | null } };
  league: { country: string }; teams: { home: { id: number; name: string }; away: { id: number; name: string } };
  goals: { home: number | null; away: number | null }; events?: Ev[];
};

const strip = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ı/g, 'i').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ß/g, 'ss');
/** نفس norm_en في tools/build.py */
export const norm = (s: string) => strip(s).replace(/\b(al|fc|cf|sc|afc|cd|ud|cp|club|de|real|deportivo|city|rotterdam)\b|[-_.']/g, ' ').split(/\s+/).filter(Boolean).join(' ');
const words = (s: string) => new Set(s.split(' ').filter(w => w.length > 2));

/** 1 = نفس الفريق أكيد (المعرّف أو الاسم مع البلد)، وأقل من 1 = تشابه أسماء */
function like(k: string[], id: number, name: string, country: string) {
  const n = norm(name), cc = country.toLowerCase().replace(/-/g, ' ');
  if (k.includes(String(id)) || (n && k.includes(`${n}@${cc}`))) return 1;
  const a = words(n);
  let best = 0;
  for (const x of k) {
    const b = x.split('@')[0];
    if (!/[a-z]/.test(b) || b.includes(':')) continue;
    if (b === n) return 0.95;
    const w = words(b), hit = [...w].filter(y => a.has(y)).length;
    if (hit) best = Math.max(best, (1.8 * hit) / (w.size + a.size));
  }
  return best;
}
/** أي مباراة من جدولنا هذي؟ إشعار على مباراة غلط أسوأ من ما في إشعار، فاللي نشك فيها ما نربطها */
export function pair(f: Fixture, ours: Ours[], T: Record<string, Team>): Ours | null {
  const t = Date.parse(f.fixture.date), c: [number, Ours][] = [];
  for (const m of ours) {
    if (Math.abs(m.t - t) > 30 * 6e4) continue;
    const h = like(T[m.home].k, f.teams.home.id, f.teams.home.name, f.league.country), a = like(T[m.away].k, f.teams.away.id, f.teams.away.name, f.league.country);
    if (Math.max(h, a) === 1 || (h + a >= 1.5 && Math.min(h, a) >= 0.5)) c.push([h + a, m]);
  }
  c.sort((x, y) => y[0] - x[0]);
  return c.length && (c.length < 2 || c[0][0] - c[1][0] > 0.2) ? c[0][1] : null;
}

/** نفس الاسم بكتابة ثانية: Ramy / Rami، Najm / Nagm، Aymane / Ayman، Mohammed / Mohamed */
const fold = (w: string) => w.replace(/ph/g, 'f').replace(/ou|oo/g, 'u').replace(/[ye]/g, 'i').replace(/o/g, 'u').replace(/g(?!h)/g, 'j').replace(/(.)\1+/g, '$1').replace(/(?<=.{3})i$/, '');
/** فرق حرف واحد أو أقل */
function near(a: string, b: string) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
/** الاسم العربي من قائمة الفريق [اسمه باللاتيني، اسمه بالعربي]. لازم يطلع لاعب واحد بس، وإلا "" وما نخمّن */
export function arabic(name: string, list: [string, string, number?][] = []) {
  const p = strip(name).replace(/['’`]/g, '').split(/[\s.\-]+/).filter(Boolean), short = p.filter(x => x.length === 1), full = p.filter(x => x.length > 1);
  if (!full.length) return '';
  const sq = list.map(([s, a]) => [s.split('-').filter(Boolean), a] as const);
  // أول شي نفس الحروف، وبعدها نفس الاسم بكتابة ثانية
  for (const f of [(w: string) => w, fold]) {
    const F = full.map(f), inits = (w: string[]) => short.every(x => w.some(y => y[0] === x && !F.includes(f(y))));
    for (const ok of [
      (w: string[]) => !short.length && w.length === F.length && w.every(x => F.includes(f(x))),
      (w: string[]) => F.every(x => w.some(y => f(y) === x)) && inits(w),
      // الاسم عندهم أطول من اللي في القائمة: Kodjo Fo-Doh Laba ← kodjo-laba
      (w: string[]) => w.length > 1 && w.every(x => F.includes(f(x))),
      // اسم كامل من كلمتين وأكثر، وكل كلمة فرقها حرف واحد بالكثير: Georgios / Giorgos
      ...(f === fold && !short.length && F.length > 1 ? [(w: string[]) => w.length === F.length && w.every((x, i) => near(f(x), F[i]))] : []),
    ]) { const r = new Set(sq.filter(([w]) => ok(w)).map(x => x[1])); if (r.size > 1) return ''; if (r.size) return [...r][0]; }
  }
  return '';
}

const PENS = 'penalty shootout';
/** الأهداف من الأحداث. في الهدف العكسي نتأكد من الطرف بالنتيجة، ولو العدد ما يطابق النتيجة ok = false */
/** لاعب من تشكيلة المصدر: بالاسم، وإذا ما انعرف برقم قميصه بشرط كلمة من اسمه تطابق. وإلا "" */
export function player(name: string, num: number | null, list: [string, string, number?][] = []) {
  const a = arabic(name, list); if (a || !num) return a;
  const c = list.filter(x => x[2] === num), w = strip(name).split(/[^a-z]+/).filter(x => x.length > 3).map(fold);
  return c.length === 1 && c[0][0].split('-').some(x => x.length > 3 && w.includes(fold(x))) ? c[0][1] : '';
}
/** ids: من تشكيلة المباراة، رقم اللاعب عند المصدر ← اسمه المشهور. الاسم اللاتيني الكامل p ما يطلع برا السيرفر أبداً */
export function goals(f: Fixture, s: [number, number], keys: [string, string], N: Names, ids: Record<string, string> = {}): { g: Goal[]; ok: boolean } {
  const g: Goal[] = (f.events ?? []).filter(e => e.type.toLowerCase() === 'goal' && e.detail !== 'Missed Penalty' && (e.comments ?? '').toLowerCase() !== PENS).map(e => {
    const i: Side = e.team.id === f.teams.home.id ? 0 : 1, own = e.detail === 'Own Goal', p = e.player?.name ?? '';
    return { i, p, a: ids[e.player?.id ?? ''] || (p ? arabic(p, N[keys[own ? 1 - i : i]]) || (own ? arabic(p, N[keys[i]]) : '') : ''), t: e.time.elapsed + (e.time.extra ? '+' + e.time.extra : ''), k: own ? 'o' : e.detail === 'Penalty' ? 'p' : 'n' };
  });
  const fit = (x: Goal[]) => x.filter(y => y.i === 0).length === s[0] && x.filter(y => y.i === 1).length === s[1];
  if (fit(g)) return { g, ok: true };
  const flip = g.map(x => (x.k === 'o' ? { ...x, i: (1 - x.i) as Side } : x));
  return fit(flip) ? { g: flip, ok: true } : { g, ok: false };
}

export const OVER = ['FT', 'AET', 'PEN', 'AWD', 'WO', 'ABD', 'CANC', 'PST', 'SUSP'];
const LATE = 8 * 6e4;
export const GAP = 10 * 6e4;
const kind = { n: '', p: ' (ركلة جزاء)', o: ' (هدف عكسي)' };
/** hold: كم مرة ورا بعض لازم تتم النتيجة أقل قبل ما نقول «إلغاء هدف» */
type Info = { m: Ours; T: Record<string, Team>; N: Names; ids?: Record<string, string>; hold?: number };
const line = (x: Info, s: [number, number]) => `${x.T[x.m.home].ar} ${s[0]} - ${s[1]} ${x.T[x.m.away].ar}`;
/** اسم الفريق بعد اللام: للعين، لشباب الأهلي */
export const li = (n: string) => (n.startsWith('ال') ? 'لل' + n.slice(2) : 'ل' + n);
/** 90+4 عقب كلام عربي تنقلب 4+90، والعلامة \u200e تثبتها */
const ltr = (t: string) => (t.includes('+') ? `\u200e${t}\u200e` : t);
function msg(x: Info, i: Side, s: [number, number], g: Goal | undefined, min: string, cid: string, sound: boolean): Push {
  const n = x.T[i ? x.m.away : x.m.home].ar, side = (k: string) => [x.T[k].ar, x.T[k].logo ?? ''];
  const pic = { body: line(x, s), data: { h: side(x.m.home), a: side(x.m.away), s: [...s], i, min, p: g?.a ?? '', g: g?.k ?? 'n' } };
  return { pic, cid, sound, title: `هدف ${li(n)}${min ? ` في الدقيقة ${ltr(min)}` : ''}`, body: (g?.a ? g.a + kind[g.k] + '\n' : '') + line(x, s) };
}

/** نهاية الشوط الأول h1 وبداية الثاني h2، بنفس شكل إشعار الهدف. i = 2 يعني مب هدف لحد */
function half(x: Info, s: [number, number], g: 'h1' | 'h2', cid: string): Push {
  const p = msg(x, 0, s, undefined, '', cid, true);
  return { ...p, title: g === 'h1' ? 'نهاية الشوط الأول' : 'بداية الشوط الثاني', pic: { ...p.pic!, data: { ...p.pic!.data, i: 2, g } } };
}
const HALF: Record<string, number> = { '1H': 1, HT: 2, '2H': 3 };

/** خطوة وحدة: من الحالة السابقة وبيانات المصدر الآن إلى الحالة اليديدة والإشعارات */
export function step(o: State | null, f: Fixture, x: Info, now: number): { st: State; push: Push[] } {
  const s: [number, number] = [f.goals.home ?? 0, f.goals.away ?? 0], done = OVER.includes(f.fixture.status.short), push: Push[] = [];
  const { g, ok } = goals(f, s, [x.m.home, x.m.away], x.N, x.ids), h = HALF[f.fixture.status.short], el = f.fixture.status.elapsed;
  const mn: State['mn'] = h === 2 ? [0, Math.floor(now / 1e3)] : h && el ? [el, Math.floor(now / 1e3)] : null;
  // أول مرة نشوفها، أو السيرفر كان واقف: نحفظ النتيجة وما نرسل أهداف قديمة. إلا لو كنا متابعين من قبل البداية
  if (!o || now - o.at > GAP) return { st: { m: x.m.id, fid: f.fixture.id, s, g: ok ? g : [], at: now, rev: (o?.rev ?? 0) + 1, down: 0, pend: [], done, h, mn }, push };
  const st: State = { ...o, at: now, done, mn, pend: o.pend.filter(p => now - p.at < LATE) };
  if (s[0] < o.s[0] || s[1] < o.s[1]) {
    // المصدر أحياناً يرجع لنتيجة أقدم لحظة: ما نقول «انلغى» إلا لو تكررت
    // hold مرات، أو نفس عددها بالدقايق: وقت التوفير نسأل كل 4 دقايق ونص، فما ننطر 4 لفات (31 ديسمبر، الاتحاد × التعاون)
    const hold = x.hold ?? 1, low = o.down ? o.low ?? o.at : now;
    if (o.down < hold && !(o.down && now - low >= hold * 6e4 - 5e3)) return { st: { ...st, down: o.down + 1, low, done: false }, push };
    for (const i of [0, 1] as Side[]) if (s[i] < o.s[i]) push.push({ cid: `g${st.fid}-${i}-${o.s[i]}-${o.rev}`, sound: true, title: `إلغاء هدف ${x.T[i ? x.m.away : x.m.home].ar}`, body: line(x, s) });
    st.rev++; st.pend = st.pend.filter(p => p.n <= s[p.i]);
  }
  st.down = 0; delete st.low;
  const at = (i: Side, n: number) => (ok ? g.filter(y => y.i === i)[n - 1] : undefined);
  const e = f.fixture.status.elapsed, clock = e ? e + (f.fixture.status.extra ? '+' + f.fixture.status.extra : '') : '';
  // الاسم وصل بعد الإشعار: نحدّث نفس الإشعار بدون صوت
  st.pend = st.pend.filter(p => { const y = at(p.i, p.n); if (!y?.p) return true; if (!y.a) return false; const q: [number, number] = [...s]; push.push(msg(x, p.i, q, y, y.t, p.cid, false)); return false; });
  for (const i of [0, 1] as Side[]) if (s[i] > o.s[i]) {
    const y = at(i, s[i]), cid = `g${st.fid}-${i}-${s[i]}-${st.rev}`;
    push.push(msg(x, i, s, y, y?.t ?? clock, cid, true));
    if (!y?.p) st.pend.push({ i, n: s[i], cid, at: now });
  }
  // أكثر من النتيجة = فيها هدف انلغى، فما نعرف أي واحد
  const few = (l: Goal[]) => ([0, 1].every(i => l.filter(y => y.i === i).length <= s[i]) ? l : []);
  // قائمة بدون أحداث والنتيجة نفسها: الهدافين اللي عندنا يتمون
  if (ok) st.g = g;
  else if (s[0] !== o.s[0] || s[1] !== o.s[1]) {
    // هدف يديد وتفاصيله ما وصلت: الأهداف اللي نعرفها تتم، واليديد بدقيقته وبدون اسم لين يوصل. وهدفين مع بعض ما نعرف دقيقة كل واحد، فتتم اللي نعرفها بس
    const full = s[0] + s[1] === o.s[0] + o.s[1] + 1 && [0, 1].every(i => o.g.filter(y => y.i === i).length === o.s[i] && s[i] >= o.s[i]);
    st.g = full ? [...o.g, ...([0, 1] as Side[]).flatMap(i => Array.from({ length: s[i] - o.s[i] }, () => ({ i, a: '', p: '', t: clock, k: 'n' as const })))] : few(o.g);
  } else if (f.events) st.g = few(o.g);
  st.s = s;
  // الشوط ما يرجع لورا، فكل إشعار يوصل مرة وحدة. وبداية الشوط الثاني ما تنرسل لو عرفناها متأخرين
  if (h && h > (o.h ?? 0)) {
    st.h = h;
    if (h === 2 && o.h === 1) push.push(half(x, s, 'h1', `g${st.fid}-h1`));
    if (h === 3 && o.h === 2 && (e ?? 45) <= 52) push.push(half(x, s, 'h2', `g${st.fid}-h2`));
  }
  return { st, push };
}
