import assert from 'node:assert/strict';
import test from 'node:test';
import { type Fixture, type State, step } from '../supabase/functions/jadwal/core.ts';
import { fromHighlightly, highlightly } from '../supabase/functions/jadwal/source.ts';

// شكل البيانات من توثيق Highlightly، والقيم من عندنا: تجربة منطق ومب تجربة المصدر
const KO = Date.parse('2026-12-24T15:35:00Z');
const T = { sh: { ar: 'الشارقة', k: ['sharjah@united arab emirates'] }, ain: { ar: 'العين', k: ['ain@united arab emirates', '553'] } };
const m = { id: 'x1', home: 'sh', away: 'ain', league: 'l', t: KO }, N = { ain: [['rami-rabia', 'رامي ربيعة']] } as Record<string, [string, string][]>;
const hm = (score: string | null, description = 'First half', events?: any[], more = {}): any => ({ id: 70, date: '2026-12-24T15:35:00.000Z', country: { code: 'AE', name: 'United Arab Emirates' }, league: { id: 5, season: 2026, name: 'Pro League' }, homeTeam: { id: 1, name: 'Sharjah' }, awayTeam: { id: 2, name: 'Al Ain' }, state: { description, clock: 9, score: { current: score } }, ...(events ? { events } : {}), ...more });
const goal = (time: string, team: number, player: string, type = 'Goal') => ({ team: { id: team, name: 'x' }, time, type, player, playerId: 3 });

test('تحويل المباراة: النتيجة والدقيقة وأنواع الأهداف', () => {
  const f = fromHighlightly(hm('1 - 2', 'Second half', [goal('9', 2, 'Rami Rabia'), goal('30', 2, 'x', 'Yellow Card'), goal('40', 2, 'x', 'Missed Penalty'), goal('45+1', 1, 'B', 'Penalty'), goal('60', 1, 'C', 'Own Goal'), goal('61', 1, 'C', 'VAR Goal Cancelled')]))!;
  assert.deepEqual([f.fixture.status.short, f.goals, f.teams.home.id], ['2H', { home: 1, away: 2 }, -1]);
  assert.deepEqual(f.events!.map(e => [e.time.elapsed, e.time.extra, e.team.id, e.detail]), [[9, null, -2, 'Normal Goal'], [45, 1, -1, 'Penalty'], [60, null, -1, 'Own Goal']]);
});
test('بدأت بدون نتيجة أو حالة ما نعرفها: نتجاهلها وما نقول 0-0', () => {
  assert.equal(fromHighlightly(hm(null)), null); assert.equal(fromHighlightly(hm('1 - 0', 'Unknown')), null);
  assert.equal(fromHighlightly(hm(null, 'Not started'))!.fixture.status.short, 'NS'); assert.equal(fromHighlightly(hm('1 - 0', 'Interrupted'))!.fixture.status.short, 'INT');
});
test('القائمة بدون أحداث ما تمسح الهدافين', () => {
  const X = { m, T, N }; let s: State | null = null, now = KO;
  const go = (x: any) => { const r = step(s, fromHighlightly(x) as Fixture, X, now += 6e4); s = r.st; return r.push; };
  go(hm('0 - 0')); assert.equal(go(hm('0 - 1', 'First half', [goal('9', 2, 'Rami Rabia')]))[0].body, 'رامي ربيعة\nالشارقة 0 - 1 العين');
  assert.equal(go(hm('0 - 1')).length, 0); assert.equal(s!.g.length, 1); go(hm('0 - 2')); assert.deepEqual(s!.g.map(g => !!g.a), [true, false]);
});
function make(reply: (u: URL) => any) {
  const kv = new Map<string, any>(), calls: string[] = []; let now = KO;
  const src = highlightly({ key: 'k', now: () => now, count: async () => {}, get: async k => kv.get(k), put: async (k, v) => kv.set(k, v), fetch: (async (u: string, o: any) => { assert.equal(o.headers['x-rapidapi-key'], 'k'); const x = new URL(u); assert.equal(x.host, 'soccer.highlightly.net'); calls.push(x.pathname + x.search); return new Response(JSON.stringify(reply(x))); }) as any });
  return { src, calls, later: (n: number) => { now += n; } };
}
const other = (i: number, league = 900) => hm('0 - 0', 'First half', undefined, { id: 1000 + i, league: { id: league }, homeTeam: { id: 553, name: 'Foo ' + i }, awayTeam: { id: 554, name: 'Bar ' + i } });
test('اليوم كله مرة، وبعدها دوري المباراة بس', async () => {
  const day = [...Array.from({ length: 140 }, (_, i) => other(i)), hm('0 - 0')];
  const { src, calls, later } = make(u => { const o = +(u.searchParams.get('offset') ?? 0), l = u.searchParams.get('leagueId'), d = l ? day.filter(x => x.league.id === +l) : day; return { data: d.slice(o, o + 100), pagination: { totalCount: d.length } }; });
  assert.equal((await src.live([m], [m], T)).length, 141); assert.equal(calls.length, 2);
  later(6e4); assert.equal((await src.live([m], [m], T))[0].fixture.id, 70);
  assert.equal(calls.length, 3); assert.match(calls[2], /date=2026-12-24.*leagueId=5$/);
});
test('مباراة ما لقيناها: نعيد البحث كل ساعة ومب كل دقيقة', async () => {
  const { src, calls, later } = make(() => ({ data: [other(1)], pagination: { totalCount: 1 } }));
  for (let i = 0; i < 30; i++) { await src.live([m], [m], T); later(6e4); }
  assert.equal(calls.length, 1); later(36e5); await src.live([m], [m], T); assert.equal(calls.length, 2);
});
test('مباراة برقمها ترجع في قائمة', async () => { const { src } = make(u => [hm('0 - 1', 'Finished', [goal('9', 2, 'Rami Rabia')], { id: +u.pathname.split('/').pop()! })]); assert.equal((await src.byId([70]))[0].events!.length, 1); });
test('النتيجة تنقص كم دقيقة وترد: ولا إشعار غلط، ولو تمت ناقصة نقول انلغى', () => {
  const run = (list: string[]) => { let s: State | null = null, now = KO; return list.map(x => { const r = step(s, fromHighlightly(hm(x)) as Fixture, { m, T, N, hold: 4 }, now += 6e4); s = r.st; return r.push.length; }); };
  assert.deepEqual(run(['0 - 0', '0 - 1', '0 - 0', '0 - 0', '0 - 0', '0 - 0', '0 - 1', '0 - 0', '0 - 1']), [0, 1, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(run(['0 - 0', '0 - 1', '0 - 0', '0 - 0', '0 - 0', '0 - 0', '0 - 0', '0 - 0']), [0, 1, 0, 0, 0, 0, 1, 0]);
});
