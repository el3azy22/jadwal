// يباله قاعدة Postgres فاضية: PG=postgres://… node --test test/server.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, before } from 'node:test';
import { make, playLeft } from '../supabase/functions/jadwal/app.ts';
import { highlightly } from '../supabase/functions/jadwal/source.ts';

const skip = !process.env.PG;
let sql: any, now = Date.parse('2026-12-24T15:34:00Z'), live: any[] = [], byId: any[] = [], calls: string[] = [], sent: any[] = [], dead = '', apiDown = false, tick = '';
const today = { date: '2026-12-24', teams: { sh: { ar: 'الشارقة', k: ['sharjah@united arab emirates'] }, ain: { ar: 'العين', k: ['ain@united arab emirates', 'uae_ain'] } }, matches: [{ id: 'm-1', home: 'sh', away: 'ain', league: 'fs:UAE', mins: 1175, status: 'NS' }] };
const players = { nt: ['fs:ASIA: Asian Cup'], p: { ain: [['rami-rabia', 'رامي ربيعة']] } };
const fake = (async (u: string, o: any = {}) => {
  const r = (v: unknown) => new Response(JSON.stringify(v));
  if (u.includes('today.json')) return r(today);
  if (u.includes('players.json')) return r(players);
  if (u.includes('api-sports')) { calls.push(u.split('?')[1]); if (apiDown) return r({ errors: { token: 'bad' } }); return r({ errors: [], response: u.includes('ids=') ? byId : live }); }
  if (u.includes('getReceipts')) return r({ data: {} });
  const b = JSON.parse(o.body); sent.push(b);
  return r({ data: b.to.map((t: string, i: number) => (t === dead ? { status: 'error', message: 'x', details: { error: 'DeviceNotRegistered' } } : { status: 'ok', id: Math.random() + '-' + i })) });
}) as unknown as typeof fetch;
let app: (r: Request) => Promise<Response>;
const post = (p: string, b: unknown, h = {}) => app(new Request('http://x/jadwal/' + p, { method: 'POST', body: JSON.stringify(b), headers: h }));
const go = async () => { now += 15000; return (await post('tick', {}, { 'x-tick': tick })).json(); };
const tok = (n: number) => `ExponentPushToken[${String(n).padStart(22, 'a')}]`;
const f = (h: number, a: number, events: any = [], short = '1H') => ({ fixture: { id: 7, date: '2026-12-24T15:35:00+00:00', status: { short, elapsed: 9 } }, league: { country: 'United-Arab-Emirates' }, teams: { home: { id: 1, name: 'Sharjah FC' }, away: { id: 2, name: 'Al Ain' } }, goals: { home: h, away: a }, events });
const goal = { time: { elapsed: 9, extra: null }, team: { id: 2 }, player: { id: 5, name: 'Rami Rabia' }, type: 'Goal', detail: 'Normal Goal', comments: null };

before(async () => {
  if (skip) return;
  const { default: postgres } = await import(process.env.PGLIB ?? 'postgres');
  sql = postgres(process.env.PG!, { onnotice: () => {} });
  await sql.unsafe('drop schema if exists goals cascade'); for (const f of ['20261228120000_goals', '20261230160000_pic']) await sql.unsafe(readFileSync(new URL(`../supabase/migrations/${f}.sql`, import.meta.url), 'utf8'));
  tick = (await sql`select v from goals.kv where k = 'tick'`)[0].v;
  app = make({ sql, fetch: fake, key: 'k', now: () => now, log: () => {} });
});
after(async () => { await sql?.end(); });

test('من التسجيل لين الإشعار', { skip }, async () => {
  assert.equal((await post('register', { token: 'x' })).status, 400);
  assert.equal((await post('tick', {})).status, 401); assert.equal((await post('tick', {}, { 'x-tick': 'no' })).status, 401);
  await post('register', { token: tok(1), keys: ['c|uae_ain'], on: [], off: [] });   // يتابع العين
  await post('register', { token: tok(2), keys: ['c|2939'], on: [], off: [] });      // فريق ثاني
  await post('register', { token: tok(3), keys: [], on: ['m-1'], off: [] });          // ضغط الجرس بس
  await post('register', { token: tok(4), keys: ['c|uae_ain'], on: [], off: ['m-1'] }); // سكّر جرس هالمباراة
  await post('register', { token: tok(5), keys: ['n|uae_ain'], on: [], off: [] });    // مفتاح منتخب
  await post('register', { token: tok(6), keys: ['c|uae_ain'], on: [], off: [] }); await post('register', { token: tok(6), keys: [], on: [], off: [] }); // سجل وبعدها وقف
  live = [f(0, 0)]; assert.equal((await go()).paired, 1); assert.equal(sent.length, 0);
  live = [f(0, 1, [goal])]; await go(); await go();
  assert.equal(sent.length, 1); assert.deepEqual(sent[0].to.sort(), [tok(1), tok(3)]);
  assert.equal(sent[0].title, 'هدف للعين في الدقيقة 9'); assert.equal(sent[0].body, 'رامي ربيعة\nالشارقة 0 - 1 العين'); assert.ok(sent[0].collapseId.length <= 64); assert.equal(sent[0].data.id, 'm-1');
  assert.deepEqual(await (await app(new Request('http://x/jadwal/goals'))).json(), { 'm-1': { s: [0, 1], at: now, mn: [9, now / 1000], g: [[1, 'رامي ربيعة', '9', 'n']] } });
});
test('لفتين مع بعض: وحدة بس تشتغل', { skip }, async () => {
  now += 15000; const n = sent.length; live = [f(1, 1, undefined)]; byId = [f(1, 1, [goal, { ...goal, team: { id: 1 }, player: { id: 6, name: null } }])];
  const h = { 'x-tick': tick }, r = await Promise.all([1, 2, 3].map(async () => (await post('tick', {}, h)).json()));
  assert.equal(r.filter(x => x.busy).length, 2); assert.equal(sent.length, n + 1);
});
test('جهاز انحذف منه التطبيق ينشال', { skip }, async () => { dead = tok(1); live = [f(2, 1, [])]; await go(); assert.equal((await sql`select 1 from goals.devices where token = ${dead}`).length, 0); });
test('المصدر تعطل: القفل ينفتح ونكمل بعدها', { skip }, async () => { apiDown = true; assert.deepEqual(await go(), { error: 'server' }); apiDown = false; assert.equal((await go()).live, 1); });
test('خلصت وطلعت من المباشر: نجيب النهاية مرة، وبعدها ولا طلب', { skip }, async () => {
  live = []; byId = [f(2, 1, [goal], 'FT')]; await go(); assert.match(calls.at(-1)!, /^ids=7$/); const n = calls.length;
  assert.deepEqual(await go(), { live: 0 }); assert.equal(calls.length, n);
});
test('Highlightly: سؤال كل دقيقة، والهدف باسمه، والإيقاف من القاعدة', { skip }, async () => {
  await sql`delete from goals.live`; now = Date.parse('2026-12-24T15:34:00Z'); dead = ''; sent = [];
  let score = '0 - 0', n = 0, lu = 0;
  const one = (events?: any) => ({ id: 70, date: '2026-12-24T15:35:00.000Z', country: { name: 'United Arab Emirates' }, league: { id: 5 }, homeTeam: { id: 1, name: 'Sharjah' }, awayTeam: { id: 2, name: 'Al Ain' }, state: { description: 'First half', clock: 9, score: { current: score } }, ...(events ? { events } : {}) });
  const net = (async (u: string, o: any) => { if (!u.includes('highlightly')) return fake(u, o); n++; return new Response(JSON.stringify(/lineups/.test(u) ? (n--, lu++, { homeTeam: {}, awayTeam: { initialLineup: [[{ id: 4, name: 'R. Rabia', number: 5 }]], substitutes: [{ id: null, name: 'X' }] } }) : /matches\/70/.test(u) ? [one([{ team: { id: 2 }, time: '9', type: 'Goal', player: 'Hisham Aziz Filho', playerId: 4 }])] : { data: [one()], pagination: { totalCount: 1 } })); }) as any;
  const was = app; app = make({ sql, fetch: net, key: 'k', source: highlightly, now: () => now, log: () => {} });
  await post('register', { token: tok(9), keys: ['c|uae_ain'], on: [], off: [] });
  for (let i = 0; i < 4; i++) await go();
  assert.equal(n, 1); score = '0 - 1'; for (let i = 0; i < 4; i++) await go();
  assert.equal(sent.length, 1); assert.equal(sent[0].body, 'رامي ربيعة\nالشارقة 0 - 1 العين'); assert.equal(n, 3); assert.equal(lu, 1);
  for (let i = 0; i < 4; i++) await go(); assert.equal(sent.length, 1); assert.equal(n, 4);
  assert.equal((await sql`select st from goals.live`)[0].st.g.length, 1);
  assert.equal((await post('probe', { path: '/leagues' })).status, 401); assert.equal((await post('probe', { path: '@evil.com/x' }, { 'x-tick': tick })).status, 400);
  assert.equal((await (await post('probe', { path: '/leagues' }, { 'x-tick': tick })).json()).status, 200);
  // عقب وقفة طويلة (بين الشوطين) الهدافون يتمون
  now += 12 * 6e4; await go(); assert.equal((await sql`select st from goals.live`)[0].st.g.length, 1); assert.equal(sent.length, 1);
  // الباقة المجانية: محد يتابع المباراة = ولا طلب
  await sql`insert into goals.kv (k, v) values ('cap', '95')`; await sql`update goals.devices set keys = '{c|other}', on_ = '{}'`;
  now += 6e4; const q = n; assert.deepEqual(await go(), { live: 0 }); assert.equal(n, q);
  await sql`delete from goals.kv where k = 'cap'`;
  await sql`insert into goals.kv (k, v) values ('on', 'false')`; now += 6e4; assert.deepEqual(await go(), { off: 'paused' }); await sql`delete from goals.kv where k = 'on'`; app = was;
});

test('صورة الهدف: للأجهزة اللي تعرضها بس', { skip }, async () => {
  await sql`delete from goals.live`; await sql`delete from goals.devices`; await sql`update goals.kv set v = '0' where k = 'lease'`; dead = ''; sent = []; now = Date.parse('2026-12-24T15:34:00Z');
  await post('register', { token: tok(1), keys: ['c|uae_ain'], on: [], off: [] }); await post('register', { token: tok(2), keys: ['c|uae_ain'], on: [], off: [], pic: true });
  live = [f(0, 0)]; await go(); live = [f(0, 1, [{ ...goal, time: { elapsed: 90, extra: 4 } }])]; await go();
  assert.equal(sent.length, 2); const [a, b] = sent; assert.deepEqual([a.to, b.to], [[tok(1)], [tok(2)]]);
  assert.equal(a.body, 'رامي ربيعة\nالشارقة 0 - 1 العين'); assert.equal(a.categoryId, undefined); assert.deepEqual(a.data, { id: 'm-1' });
  assert.equal(b.title, a.title); assert.equal(b.body, 'الشارقة 0 - 1 العين'); assert.equal(b.categoryId, 'goal');
  assert.deepEqual(b.data, { id: 'm-1', h: ['الشارقة', ''], a: ['العين', ''], s: [0, 1], i: 1, min: '90+4', p: 'رامي ربيعة', g: 'n' });
  // آيفون إنجليزي: عنوانه مسافة والسطرين في النص، حتى في الإلغاء
  await post('register', { token: tok(3), keys: ['c|uae_ain'], on: [], off: [], pic: true, flat: true }); sent = []; live = [f(1, 1, [goal, { ...goal, team: { id: 1 }, time: { elapsed: 43, extra: null }, player: { id: 6, name: 'X' } }])]; await go();
  const e = sent.find(x => x.to[0] === tok(3)); assert.deepEqual([e.title, e.body, e.categoryId, e.data.min], [' ', 'هدف للشارقة في الدقيقة 43\nالشارقة 1 - 1 العين', 'goal', '43']); assert.equal(sent.length, 3);
  sent = []; live = [f(1, 0)]; await go(); await go(); assert.deepEqual(sent.map(x => [x.title, x.body]), [['إلغاء هدف العين', 'الشارقة 1 - 0 العين'], [' ', 'إلغاء هدف العين\nالشارقة 1 - 0 العين']]);
  await post('register', { token: tok(3), keys: [], on: [], off: [] });
  sent = []; live = [f(0, 0)]; await go(); await go(); assert.equal(sent.length, 1); assert.match(sent[0].title, /^إلغاء/); assert.equal(sent[0].categoryId, undefined); assert.deepEqual(sent[0].to.sort(), [tok(1), tok(2)].sort());
});
test('باقي وقت اللعب', () => {
  const T = Date.parse('2026-12-24T12:00:00Z'), M = 6e4;
  assert.equal(playLeft([T], T), 130 * M); assert.equal(playLeft([T, T + 60 * M], T), 190 * M); assert.equal(playLeft([T, T + 300 * M], T), 260 * M);
  assert.equal(playLeft([T - 128 * M], T), 15 * M); assert.equal(playLeft([T + 11 * 60 * M], T), 60 * M);
});
/** مباراة كاملة وهمية على الباقة المجانية: 100 طلب وعقبها المصدر يرد 429، مثل الحقيقي. late = كم دقيقة لين يوصل اسم الهداف */
async function replay(o: { goals: number[]; late: number; extra: [number, number]; used?: number; name?: string }) {
  await sql`delete from goals.live`; await sql`delete from goals.kv where k like 'used:%' or k like 'hl:%' or k in ('today.json', 'pace')`; await sql`delete from goals.devices`; await sql`update goals.kv set v = '0' where k = 'lease'`;
  await sql`insert into goals.kv (k, v) values ('cap', '95') on conflict (k) do update set v = excluded.v`;
  const KO = Date.parse('2026-12-24T15:35:00Z'), H1 = 45 + o.extra[0], H2 = H1 + 15, END = H2 + 45 + o.extra[1];
  if (o.used) await sql`insert into goals.kv (k, v) values (${'used:' + new Date(KO).toISOString().slice(0, 10)}, ${sql.json(o.used)})`;
  let n = o.used ?? 0, refused = 0, last = 0, gap = 0; const at: number[] = [], when: number[] = [], halves: number[] = [], texts: string[] = [];
  const net = (async (u: string, q: any) => {
    if (u.includes('/push/send')) { const b = JSON.parse(q.body); if (!b.title.includes('الشوط')) texts.push(b.body); if (b.sound) (b.title.includes('الشوط') ? halves : when).push((now - KO) / 6e4); return fake(u, q); }
    if (!u.includes('highlightly')) return fake(u, q);
    if (++n > 100) { refused++; return new Response('{}', { status: 429 }); }
    if (u.includes('/lineups/')) return new Response(JSON.stringify({ awayTeam: { initialLineup: [[{ id: 4, name: 'R. Rabia', number: 5 }]] } }));
    const e = (now - KO) / 6e4, done = o.goals.filter(g => e >= g), c = e < 0 ? 'Not started' : e < H1 ? 'First half' : e < H2 ? 'Half time' : e < END ? 'Second half' : 'Finished';
    if (!u.includes('/matches/')) { if (last && e < END) gap = Math.max(gap, e - last); last = e; }
    const m = (ev: boolean) => ({ id: 70, date: '2026-12-24T15:35:00.000Z', country: { name: 'United Arab Emirates' }, league: { id: 5 }, homeTeam: { id: 1, name: 'Sharjah' }, awayTeam: { id: 2, name: 'Al Ain' }, state: { description: c, clock: 9, score: { current: `0 - ${done.length}` } }, ...(ev ? { events: done.map(g => ({ team: { id: 2 }, time: '9', type: 'Goal', player: e >= g + o.late ? o.name ?? 'R. Rabia' : null, playerId: 4 })) } : {}) });
    const other = { ...m(false), id: 1, league: { id: 6 }, country: { name: 'Mali' }, homeTeam: { id: 8, name: 'Foo' }, awayTeam: { id: 9, name: 'Bar' } }; // اليوم 301 مباراة = 4 طلبات
    return new Response(JSON.stringify(u.includes('/matches/') ? [m(true)] : u.includes('leagueId') ? { data: [m(false)] } : { data: +(u.match(/offset=(\d+)/)?.[1] ?? 0) < 300 ? Array(100).fill(other) : [m(false)], pagination: { totalCount: 301 } }));
  }) as any;
  const was = app; const bad: string[] = []; app = make({ sql, fetch: net, key: 'k', source: highlightly, now: () => now, log: (...x) => { if (x[0] === 'error') bad.push(x.join(' ')); } });
  now = KO - 4 * 6e4; await post('register', { token: tok(9), keys: ['c|uae_ain'], on: [], off: [] });
  while (now < KO + (END + 20) * 6e4) await go();
  app = was; await sql`delete from goals.kv where k = 'cap'`;
  o.goals.forEach((g, i) => at.push((when[i] ?? 999) - g));
  return { n, refused, pushes: when.length, slowest: Math.max(...at), gap, bad, late: [halves[0] - H1, halves[1] - H2].map(x => Math.round(x * 100) / 100), halves: halves.length, named: texts.filter(x => x.includes('رامي ربيعة')).length };
}
for (const [name, o] of Object.entries({
  'عادية': { goals: [7, 59 + 20], late: 0, extra: [3, 5], name: 'Hisham Aziz Filho' }, 'أهداف وايد وأسماء تتأخر ووقت ضايع طويل': { goals: [3, 20, 47, 70, 85, 100, 112, 122], late: 6, extra: [6, 12] },
  'بدينا وعشرين طلب مصروفة': { goals: [30, 118], late: 2, extra: [5, 8], used: 20 },
} as Record<string, Parameters<typeof replay>[0]>)) test('مباراة كاملة بـ100 طلب: ' + name, { skip }, async t => {
  const r = await replay(o); t.diagnostic(JSON.stringify(r));
  assert.deepEqual(r.bad, []); assert.equal(r.refused, 0); assert.ok(r.n <= 95); assert.equal(r.pushes, o.goals.length); assert.equal(r.halves, 2); if (o.name) assert.equal(r.named, o.goals.length); assert.ok(Math.max(...r.late) < 4); assert.ok(r.slowest < 4 && r.gap <= 4);
});
