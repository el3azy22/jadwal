import { apiFootball, type Source, type SourceEnv } from './source.ts';
import { GAP, type Fixture, goals, type Names, OVER, type Ours, pair, player, type Push, type State, step, type Team } from './core.ts';

// deno-lint-ignore no-explicit-any
type Sql = any;
export type Env = { sql: Sql; fetch: typeof fetch; key: string; expo?: string; source?: (e: SourceEnv) => Source; now?: () => number; log?: (...a: unknown[]) => void };
type Day = { date: string; teams: Record<string, Team>; matches: { id: string; home: string; away: string; league: string; mins: number; status: string }[] };
type Players = { nt: string[]; p: Names };

const SITE = 'https://el3azy.com/jadwal/data/', PUSH = 'https://exp.host/--/api/v2/push/';
const json = (v: unknown, status = 200, h: Record<string, string> = {}) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...h } });

/** كم باقي من وقت اللعب لين نص الليل UTC: المباراة 130 دقيقة بالاستراحة والوقت الضايع، والمتداخلة تنحسب مرة. واللي طولت نعطيها ربع ساعة */
export function playLeft(starts: number[], t: number) {
  const end = (Math.floor(t / 864e5) + 1) * 864e5; let sum = 0, at = t;
  for (const s of [...starts].sort((a, b) => a - b)) {
    if (s > end || t > s + 4 * 36e5) continue;
    const a = Math.max(at, s), b = Math.min(end, Math.max(s + 130 * 6e4, s < t ? t + 15 * 6e4 : 0)); if (b > a) { sum += b - a; at = b; }
  }
  return sum;
}

export function make(E: Env) {
  const { sql } = E, now = E.now ?? Date.now, log = E.log ?? console.log;
  const get = async (k: string) => (await sql`select v, extract(epoch from at) * 1000 as at from goals.kv where k = ${k}`)[0] as { v: any; at: string } | undefined;
  const put = (k: string, v: unknown) => sql`insert into goals.kv (k, v, at) values (${k}, ${sql.json(v)}, to_timestamp(${now() / 1000})) on conflict (k) do update set v = excluded.v, at = excluded.at`;

  /** ملف من صفحتنا، نعيد قرايته كل كم دقيقة. لو ما رد نكمل بآخر نسخة */
  async function site<T>(f: string, ttl: number): Promise<T | null> {
    const c = await get(f);
    if (c && now() - Number(c.at) < ttl) return c.v;
    try {
      const r = await E.fetch(`${SITE}${f}?t=${Math.floor(now() / 6e4)}`, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(String(r.status));
      const v = await r.json(); await put(f, v); return v as T;
    } catch (e) { log('site', f, String(e)); return c?.v ?? null; }
  }
  /** cap في القاعدة = حد الباقة المجانية. بدونه حد المصدر */
  const capOf = async () => Number((await get('cap'))?.v) || 0;
  const usedKey = () => 'used:' + new Date(now()).toISOString().slice(0, 10);
  const used = async () => Number((await get(usedKey()))?.v) || 0;
  /** عداد طلبات المصدر على يوم UTC، عشان ما نتعدى الباقة */
  async function count() {
    const k = usedKey();
    if ((await used()) >= ((await capOf()) || src.max)) throw new Error('daily limit');
    await sql`insert into goals.kv (k, v) values (${k}, '1') on conflict (k) do update set v = to_jsonb((goals.kv.v #>> '{}')::int + 1)`;
  }
  const src: Source = (E.source ?? apiFootball)({ fetch: E.fetch, key: E.key, count, now, get: async k => (await get(k))?.v, put });

  const H = { 'content-type': 'application/json', accept: 'application/json', ...(E.expo ? { authorization: 'Bearer ' + E.expo } : {}) };
  async function post(path: string, body: unknown) {
    for (let i = 0; ; i++) {
      try {
        const r = await E.fetch(PUSH + path, { method: 'POST', headers: H, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
        if (r.ok) return (await r.json()).data;
        if (r.status !== 429 && r.status < 500) { log('expo', r.status, (await r.text()).slice(0, 200)); return null; }
      } catch (e) { log('expo', String(e)); }
      if (i === 2) return null;
      await new Promise(f => setTimeout(f, 500 * 2 ** i));
    }
  }
  const drop = (t: string[]) => (t.length ? sql`delete from goals.devices where token = any(${t})` : null);
  /** 100 جهاز في الطلب، و5 طلبات في الثانية بحد أقصى (Expo يسمح بـ600 إشعار في الثانية) */
  async function send(p: Push, m: string, keys: string[]) {
    const all: { token: string; pic: boolean; flat: boolean }[] = await sql`select token, pic, flat from goals.devices where (keys && ${keys} or ${m} = any(on_)) and not ${m} = any(off_)`;
    const dead: string[] = [], tk: { id: string; token: string }[] = [], jobs: Promise<void>[] = [];
    // flat: جهاز مب عربي يحط العنوان يسار، فالسطرين في النص والعنوان مسافة
    for (const [pic, flat] of [[false, false], [true, false], [false, true], [true, true]]) for (let to = all.filter(x => (x.pic && !!p.pic) === pic && x.flat === flat).map(x => x.token), i = 0; i < to.length; i += 100) {
      if (jobs.length) await new Promise(f => setTimeout(f, 200));
      const part = to.slice(i, i + 100), body = pic ? p.pic!.body : p.body;
      jobs.push(post('send', { to: part, ...(flat ? { title: ' ', body: `${p.title}\n${body}` } : { title: p.title, body }), ...(pic ? { categoryId: 'goal' } : {}), ...(p.sound ? { sound: 'default' } : { interruptionLevel: 'passive' }), collapseId: p.cid, threadId: m.slice(-60), ttl: 1800, priority: 'high', data: { id: m, ...(pic ? p.pic!.data : {}) } }).then(d => {
        (Array.isArray(d) ? d : []).forEach((x, j) => { if (x.status === 'ok') tk.push({ id: x.id, token: part[j] }); else if (x.details?.error === 'DeviceNotRegistered') dead.push(part[j]); else log('ticket', x.message); });
      }));
    }
    await Promise.all(jobs); await drop(dead);
    if (tk.length) await sql`insert into goals.tickets (id, token) select * from unnest(${tk.map(x => x.id)}::text[], ${tk.map(x => x.token)}::text[]) on conflict do nothing`;
    return all.length;
  }
  /** عقب ربع ساعة نسأل عن الإيصالات: الجهاز اللي انحذف منه التطبيق نشيله */
  async function receipts() {
    const r: { id: string; token: string }[] = await sql`delete from goals.tickets where id in (select id from goals.tickets where at < now() - interval '15 minutes' limit 900) returning id, token`;
    if (!r.length) return;
    const d = (await post('getReceipts', { ids: r.map(x => x.id) })) ?? {};
    await drop(r.filter(x => d[x.id]?.details?.error === 'DeviceNotRegistered').map(x => x.token));
    const bad = Object.values(d).find((x: any) => x.status === 'error' && x.details?.error !== 'DeviceNotRegistered') as any;
    if (bad) log('receipt', bad.details?.error, bad.message);
  }

  async function tick() {
    // لفة وحدة في نفس الوقت، وإلا يوصل الهدف مرتين
    const t = now(), [lock] = await sql`update goals.kv set v = to_jsonb(${t + 60000}::bigint) where k = 'lease' and (v #>> '{}')::bigint < ${t} returning k`;
    if (!lock) return { busy: true };
    let free = 0;
    try {
      const [day, pl, alias] = await Promise.all([site<Day>('today.json', 3 * 6e4), site<Players>('players.json', 30 * 6e4), get('alias')]);
      if (!day) return { off: 'no schedule' };
      const T = day.teams, t0 = Date.parse(day.date + 'T00:00:00+04:00'), nt = pl?.nt ?? [], N: Names = { ...pl?.p };
      // alias في القاعدة: اسم اللاعب الكامل كما يكتبه المصدر ← اسمه عندنا، بعد ما نتأكد منه (نيتو = antonio-fialho-de-carvalho-neto)
      for (const [k, l] of Object.entries((alias?.v ?? {}) as Names)) N[k] = [...l, ...(N[k] ?? []).filter(x => !l.some(y => y[0] === x[0]))];
      const ours: Ours[] = day.matches.filter(m => T[m.home] && T[m.away] && m.status !== 'PST').map(m => ({ id: m.id, home: m.home, away: m.away, league: m.league, t: t0 + m.mins * 6e4 }));
      const old = new Map<string, State>((await sql`select match, st from goals.live where match = any(${ours.map(m => m.id)})`).map((r: any) => [r.match, r.st]));
      const keysOf = (m: Ours) => [m.home, m.away, ...T[m.home].k, ...T[m.away].k].map(k => (nt.includes(m.league) ? 'n|' : 'c|') + k);
      // من 3 دقايق قبل البداية (عشان نحفظ 0-0) لين تخلص، وحدها 4 ساعات
      let mine = ours;
      const cap = await capOf();
      // الباقة المجانية: بس المباريات اللي يتابعها جهاز مسجل
      if (cap) {
        const yes = await Promise.all(ours.map(async m => (await sql`select 1 from goals.devices where (keys && ${keysOf(m)} or ${m.id} = any(on_)) and not ${m.id} = any(off_) limit 1`).length > 0));
        mine = ours.filter((_, i) => yes[i]);
      }
      const live = mine.filter(m => t > m.t - 3 * 6e4 && t < m.t + 4 * 36e5 && !old.get(m.id)?.done);
      if (!live.length) { await receipts(); return { live: 0 }; }
      if (src.every) free = t + src.every - 2000;
      const u0 = await used();
      const fs = (await src.live(live, ours, T)).filter(f => !OVER.includes(f.fixture.status.short)), by = new Map<string, Fixture>();
      // كل كم نسأل: الباقي من الطلبات على الباقي من وقت اللعب لين يتصفر العداد، وسدسها احتياط لأسماء الهدافين
      if (src.every) {
        const u1 = await used(), left = ((cap || src.max) - u1) * 5 / 6, gap = (playLeft(mine.filter(m => !old.get(m.id)?.done).map(m => m.t), t) * Math.max(1, Math.min(u1 - u0, new Set(live.map(m => m.league)).size))) / Math.max(1, left);
        free = Math.round(t + Math.max(src.every, Math.min(gap, 10 * 6e4))) - 2000;
        await put('pace', { used: u1, every: Math.round((free - t + 2000) / 1000) });
        if (gap > 3 * 6e4) log('low', u1, Math.round(gap / 1000));
      }
      const fid = new Map([...old].map(([k, s]) => [s.fid, k]));
      for (const f of fs) { const id = fid.get(f.fixture.id) ?? pair(f, live.filter(m => !old.has(m.id)), T)?.id; if (id && live.some(m => m.id === id)) by.set(id, f); }
      // نحتاج التفاصيل: خلصت وطلعت من قائمة المباشر، أو نترقب اسم الهداف والقائمة بدون أحداث (في المجانية من الدقيقة الرابعة)
      const ask = live.map(m => old.get(m.id)).filter(s => s && (!by.has(s.m) || (s.pend.some(p => !cap || t - p.at >= 4 * 6e4) && !by.get(s.m)!.events))).map(s => s!.fid);
      for (const f of await src.byId(ask)) by.set(fid.get(f.fixture.id)!, f);
      // النتيجة تغيرت، أو أول مرة نشوفها (أو عقب وقفة) وفيها أهداف: نجيب الهدافين
      const bare = live.filter(m => { const f = by.get(m.id), s = old.get(m.id); const [h, a] = s && t - s.at <= GAP ? s.s : [0, 0]; return f && !f.events && ((f.goals.home ?? 0) !== h || (f.goals.away ?? 0) !== a); }).map(m => by.get(m.id)!.fixture.id);
      if (bare.length) for (const f of await src.byId(bare)) { const id = [...by].find(([, x]) => x.fixture.id === f.fixture.id)?.[0]; if (id) by.set(id, f); }
      // التشكيلة مرة لكل مباراة أول ما تبدأ، عشان الأسماء تكون جاهزة قبل الأهداف. واللي ما عرفناه ينكتب في السجل
      const lk = 'hl:lu:' + day.date, lu: Record<string, { n: number; at: number; ids: Record<string, string> }> = (src.squad && (await get(lk))?.v) || {};
      if (src.squad) for (const m of live) {
        const f = by.get(m.id), o = lu[m.id]; if (!f || (o && (Object.keys(o.ids).length || o.n >= 3 || t - o.at < 12 * 6e4))) continue;
        // المجانية: ما نصرف الطلب إلا يوم يسجل لاعب ما عرفنا اسمه، وفي نفس اللفة قبل ما نرسل
        if (cap && !goals(f, [0, 0], [m.home, m.away], N).g.some(y => y.p && !y.a)) continue;
        const x = lu[m.id] = { n: (o?.n ?? 0) + 1, at: t, ids: {} as Record<string, string> }, miss: string[] = [];
        try {
          for (const p of await src.squad(f.fixture.id)) { const k = p.i ? m.away : m.home, a = player(p.name, p.num, N[k]); if (a) x.ids[p.id] = a; else miss.push(`${k} ${p.num} ${p.name}`); }
        } catch (e) { log('squad', m.id, String(e)); }
        if (miss.length) log('names', JSON.stringify(miss));
        await put(lk, lu);
      }
      const out: { p: Push; m: Ours }[] = [];
      for (const m of live) {
        const f = by.get(m.id); if (!f) continue;
        // انربطت وهي 0-0 أو قبل البداية: من الحين نتابعها
        const r = step(old.get(m.id) ?? null, f, { m, T, N, ids: lu[m.id]?.ids, hold: src.hold }, t);
        // نحفظ قبل ما نرسل: لو تعطلنا في النص يضيع إشعار، وهذا أهون من إشعارين
        await sql`insert into goals.live (match, st, day) values (${m.id}, ${sql.json(r.st)}, ${day.date}) on conflict (match) do update set st = excluded.st`;
        r.push.forEach(p => out.push({ p, m }));
      }
      const sent = [];
      for (const { p, m } of out) {
        sent.push([p.title, await send(p, m.id, keysOf(m))]);
      }
      if (sent.length) log('sent', JSON.stringify(sent));
      return { live: live.length, paired: by.size, sent: sent.length };
    } finally { await sql`update goals.kv set v = to_jsonb(${free}::bigint) where k = 'lease'`; }
  }

  const list = (v: unknown, n: number) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length < 140))].slice(0, n) : []);
  async function register(req: Request) {
    const raw = await req.text();
    if (raw.length > 60000) return json({ error: 'too big' }, 413);
    let b: any; try { b = JSON.parse(raw); } catch { return json({ error: 'json' }, 400); }
    if (typeof b?.token !== 'string' || !/^Expo(nent)?PushToken\[[\w-]{10,64}\]$/.test(b.token)) return json({ error: 'token' }, 400);
    const keys = list(b.keys, 2000), on = list(b.on, 80), off = list(b.off, 80);
    if (!keys.length && !on.length) { await sql`delete from goals.devices where token = ${b.token}`; return json({ ok: true }); }
    await sql`insert into goals.devices (token, keys, on_, off_, pic, flat) values (${b.token}, ${keys}, ${on}, ${off}, ${b.pic === true}, ${b.flat === true}) on conflict (token) do update set keys = excluded.keys, on_ = excluded.on_, off_ = excluded.off_, pic = excluded.pic, flat = excluded.flat, seen = now()`;
    return json({ ok: true });
  }
  /** الهدافون لصفحتنا: tools/live.py يقراها ويكتبها في بيانات اليوم. [الطرف، الاسم، الدقيقة، النوع] */
  async function goalsOut() {
    const r = await sql`select match, st from goals.live where day >= ${new Date(now() - 1728e5).toISOString().slice(0, 10)}`;
    return json(Object.fromEntries(r.map((x: any) => [x.match, { s: x.st.s, at: x.st.at, ...(x.st.mn && !x.st.done ? { mn: x.st.mn } : {}), g: x.st.g.map((g: any) => [g.i, g.a, g.t, g.k]) }])), 200, { 'cache-control': 'public, max-age=20' });
  }
  return async (req: Request): Promise<Response> => {
    const p = new URL(req.url).pathname.split('/').pop();
    try {
      if (p === 'register' && req.method === 'POST') return await register(req);
      if (p === 'goals' && req.method === 'GET') return await goalsOut();
      if (p === 'tick' && req.method === 'POST') {
        const s = await get('tick'), h = req.headers.get('x-tick');
        if (!s || !h || h !== s.v) return json({ error: 'no' }, 401);
        if (!E.key) return json({ off: 'no key' });
        // وقت التجربة نوقف اللفات من القاعدة (on = false) عشان ما تخلص طلبات الباقة المجانية
        return json((await get('on'))?.v === false ? { off: 'paused' } : await tick());
      }
      if (p === 'probe' && req.method === 'POST') {
        const s = await get('tick'), h = req.headers.get('x-tick');
        if (!s || !h || h !== s.v) return json({ error: 'no' }, 401);
        const { path } = await req.json();
        if (!E.key || !src.probe || typeof path !== 'string' || !/^\/[a-z]/.test(path)) return json({ error: E.key ? 'path' : 'no key' }, 400);
        return json(await src.probe(path));
      }
      return json({ error: 'not found' }, 404);
    } catch (e) { log('error', p, String(e)); return json({ error: 'server' }, 500); }
  };
}
