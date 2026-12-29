// يباله قاعدة Postgres فاضية: PG=postgres://… node --test test/server.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after, before } from 'node:test';
import { make } from '../supabase/functions/jadwal/app.ts';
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
  await sql.unsafe('drop schema if exists goals cascade'); await sql.unsafe(readFileSync(new URL('../supabase/migrations/20261228120000_goals.sql', import.meta.url), 'utf8'));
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
  assert.deepEqual(await (await app(new Request('http://x/jadwal/goals'))).json(), { 'm-1': { s: [0, 1], g: [[1, 'رامي ربيعة', '9', 'n']] } });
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
  let score = '0 - 0', n = 0;
  const one = (events?: any) => ({ id: 70, date: '2026-12-24T15:35:00.000Z', country: { name: 'United Arab Emirates' }, league: { id: 5 }, homeTeam: { id: 1, name: 'Sharjah' }, awayTeam: { id: 2, name: 'Al Ain' }, state: { description: 'First half', clock: 9, score: { current: score } }, ...(events ? { events } : {}) });
  const net = (async (u: string, o: any) => { if (!u.includes('highlightly')) return fake(u, o); n++; return new Response(JSON.stringify(/matches\/70/.test(u) ? [one([{ team: { id: 2 }, time: '9', type: 'Goal', player: 'R. Rabia' }])] : { data: [one()], pagination: { totalCount: 1 } })); }) as any;
  const was = app; app = make({ sql, fetch: net, key: 'k', source: highlightly, now: () => now, log: () => {} });
  await post('register', { token: tok(9), keys: ['c|uae_ain'], on: [], off: [] });
  for (let i = 0; i < 4; i++) await go();
  assert.equal(n, 1); score = '0 - 1'; for (let i = 0; i < 4; i++) await go();
  assert.equal(sent.length, 1); assert.equal(sent[0].body, 'رامي ربيعة\nالشارقة 0 - 1 العين'); assert.equal(n, 3);
  for (let i = 0; i < 4; i++) await go(); assert.equal(sent.length, 1); assert.equal(n, 4);
  assert.equal((await sql`select st from goals.live`)[0].st.g.length, 1);
  assert.equal((await post('probe', { path: '/leagues' })).status, 401); assert.equal((await post('probe', { path: '@evil.com/x' }, { 'x-tick': tick })).status, 400);
  assert.equal((await (await post('probe', { path: '/leagues' }, { 'x-tick': tick })).json()).status, 200);
  // عقب وقفة طويلة (بين الشوطين) الهدافون يتمون
  now += 12 * 6e4; await go(); assert.equal((await sql`select st from goals.live`)[0].st.g.length, 1); assert.equal(sent.length, 1);
  // التوفير: محد يتابع المباراة = ولا طلب، ومتابعة = كل 90 ثانية
  await sql`insert into goals.kv (k, v) values ('thrift', '90')`; await sql`update goals.devices set keys = '{c|other}', on_ = '{}'`;
  now += 6e4; let q = n; assert.deepEqual(await go(), { live: 0 }); assert.equal(n, q);
  await sql`update goals.devices set keys = '{c|uae_ain}' where token = ${tok(9)}`; for (let i = 0; i < 12; i++) await go(); assert.equal(n, q + 2);
  await sql`delete from goals.kv where k = 'thrift'`; now += 9e4;
  await sql`insert into goals.kv (k, v) values ('on', 'false')`; now += 6e4; assert.deepEqual(await go(), { off: 'paused' }); await sql`delete from goals.kv where k = 'on'`; app = was;
});
