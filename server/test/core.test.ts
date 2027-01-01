import assert from 'node:assert/strict';
import test from 'node:test';
import { arabic, type Fixture, li, pair, player, type State, step } from '../supabase/functions/jadwal/core.ts';

// مباراة حقيقية (24 ديسمبر 2026، الشارقة 1-2 العين) بشكل بيانات API-Football. المعرّفات والحروف اللاتينية من عندنا، فهذي تجربة منطق ومب تجربة المصدر
const T = { sh: { ar: 'الشارقة', k: ['sharjah@united arab emirates', 'uae_sharjah'] }, ain: { ar: 'العين', k: ['ain@united arab emirates', 'uae_ain'] }, nk: { ar: 'النصر', k: ['2939', 'nassr@saudi arabia'] }, nu: { ar: 'النصر', k: ['nasr@united arab emirates'] } };
const KO = Date.parse('2026-12-24T15:35:00Z'), m = { id: 'x1', home: 'sh', away: 'ain', league: 'l', t: KO };
const N = { ain: [['rami-rabia', 'رامي ربيعة'], ['giorgos-giakoumakis', 'جيورجيوس جياكوماكيس']], sh: [['kodjo-laba', 'كودجو لابا']] } as Record<string, [string, string][]>;
const X = { m, T, N };
const ev = (min: number, team: number, name: string | null, detail = 'Normal Goal', extra: number | null = null) => ({ time: { elapsed: min, extra }, team: { id: team }, player: { id: 1, name }, type: 'Goal', detail, comments: null });
const fx = (h: number, a: number, events: ReturnType<typeof ev>[] = [], el = 10, short = '1H'): Fixture => ({ fixture: { id: 7, date: '2026-12-24T15:35:00+00:00', status: { short, elapsed: el } }, league: { country: 'United-Arab-Emirates' }, teams: { home: { id: 1, name: 'Sharjah FC' }, away: { id: 2, name: 'Al-Ain' } }, goals: { home: h, away: a }, events });
function run(fs: Fixture[], gap = 15e3) { let s: State | null = null, now = KO; return fs.map(f => { const r = step(s, f, X, now += gap); s = r.st; return r; }); }

test('هدف باسم صاحبه ودقيقته', () => {
  const r = run([fx(0, 0), fx(0, 1, [ev(9, 2, 'Rami Rabia')])]);
  assert.deepEqual(r[1].push.map(p => [p.title, p.body, p.sound]), [['هدف للعين في الدقيقة 9', 'رامي ربيعة\nالشارقة 0 - 1 العين', true]]);
});
test('نهاية الشوط الأول وبداية الثاني: كل وحدة مرة، وما توصل متأخرة', () => {
  const S = (...l: [number, string][]) => run(l.map(([el, st]) => fx(1, 0, [ev(9, 1, 'Kodjo Laba')], el, st))).flatMap(r => r.push.map(p => p.title));
  const all = run([fx(1, 0, [], 44), fx(1, 0, [], 45, 'HT'), fx(1, 0, [], 45, 'HT'), fx(1, 0, [], 46, '2H'), fx(1, 0, [], 45, 'HT'), fx(1, 0, [], 47, '2H')]).flatMap(r => r.push);
  assert.deepEqual(all.map(p => [p.title, p.body]), [['نهاية الشوط الأول', 'الشارقة 1 - 0 العين'], ['بداية الشوط الثاني', 'الشارقة 1 - 0 العين']]);
  assert.deepEqual([all[0].pic!.data.i, all[0].pic!.data.g, all[1].pic!.data.g], [2, 'h1', 'h2']); assert.notEqual(all[0].cid, all[1].cid);
  const mins = run([fx(1, 0, [], 44), fx(1, 0, [], 45, 'HT'), fx(1, 0, [], 46, '2H'), fx(1, 0, [], 90, 'FT')]).map(r => r.st.mn?.[0]); assert.deepEqual(mins, [44, 0, 46, undefined]);
  assert.deepEqual(S([45, 'HT'], [46, '2H']), ['بداية الشوط الثاني']);   // أول مرة نشوفها في الاستراحة
  assert.deepEqual(S([44, '1H'], [60, '2H']), []); assert.deepEqual(S([45, 'HT'], [60, '2H']), []); assert.deepEqual(S([70, '2H'], [90, 'FT']), []);
});
test('المباراة كاملة: ثلاث إشعارات بس، والهدافين بالترتيب', () => {
  const A = ev(9, 2, 'R. Rabia'), B = ev(43, 2, 'G. Giakoumakis'), C = ev(45, 1, 'Kodjo Fo-Doh Laba');
  const r = run([fx(0, 0), fx(0, 1, [A]), fx(0, 1, [A]), fx(0, 2, [A, B]), fx(1, 2, [A, B, C]), fx(1, 2, [A, B, C], 90, 'FT')]);
  assert.equal(r.flatMap(x => x.push).length, 3);
  assert.deepEqual(r[5].st.g.map(g => [g.i, g.a, g.t]), [[1, 'رامي ربيعة', '9'], [1, 'جيورجيوس جياكوماكيس', '43'], [0, 'كودجو لابا', '45']]);
  assert.ok(r[5].st.done);
});
test('الاسم وصل متأخر: نفس الإشعار يتحدث بدون صوت، مرة وحدة', () => {
  const r = run([fx(0, 0), fx(0, 1), fx(0, 1, [ev(9, 2, null)]), fx(0, 1, [ev(9, 2, 'Rami Rabia')]), fx(0, 1, [ev(9, 2, 'Rami Rabia')])]);
  assert.deepEqual(r.map(x => x.push.length), [0, 1, 0, 1, 0]);
  assert.equal(r[1].push[0].cid, r[3].push[0].cid); assert.equal(r[3].push[0].sound, false); assert.equal(r[1].push[0].body, 'الشارقة 0 - 1 العين');
});
test('لاعب ما نعرف اسمه بالعربي: ما نخمّن ولا نكتب لاتيني', () => assert.equal(run([fx(0, 0), fx(0, 1, [ev(9, 2, 'Unknown Man')])])[1].push[0].body, 'الشارقة 0 - 1 العين'));
test('الهدف الملغي: ننطر تأكيد، وبعدها إشعار واحد مكان الأول', () => {
  const g = [ev(9, 2, 'Rami Rabia')], r = run([fx(0, 0), fx(0, 1, g), fx(0, 0), fx(0, 0), fx(0, 0), fx(0, 1, [ev(30, 2, 'Rami Rabia')])]);
  assert.deepEqual(r.map(x => x.push.map(p => p.title)), [[], ['هدف للعين في الدقيقة 9'], [], ['إلغاء هدف العين'], [], ['هدف للعين في الدقيقة 30']]);
  assert.equal(r[3].push[0].cid, r[1].push[0].cid); assert.notEqual(r[5].push[0].cid, r[1].push[0].cid);
});
test('المصدر رجع لحظة لنتيجة أقدم: ولا إشعار زيادة', () => { const g = [ev(9, 2, 'Rami Rabia')]; assert.deepEqual(run([fx(0, 0), fx(0, 1, g), fx(0, 0), fx(0, 1, g)]).map(x => x.push.length), [0, 1, 0, 0]); });
test('بدينا نتابع والمباراة ماشية، أو السيرفر وقف: ما نرسل أهداف قديمة', () => {
  assert.equal(run([fx(1, 2, [], 60)])[0].push.length, 0);
  assert.deepEqual(run([fx(0, 0), fx(1, 1)], 11 * 6e4).map(x => x.push.length), [0, 0]);
});
test('هدف عكسي وركلة جزاء، والطرف من النتيجة مهما كتبه المصدر', () => {
  for (const team of [1, 2]) {
    const r = run([fx(0, 0), fx(1, 0, [ev(20, team, 'Rami Rabia', 'Own Goal')])]);
    assert.deepEqual([r[1].push[0].title, r[1].push[0].body], ['هدف للشارقة في الدقيقة 20', 'رامي ربيعة (هدف عكسي)\nالشارقة 1 - 0 العين']);
  }
  assert.match(run([fx(0, 0), fx(0, 1, [ev(45, 2, 'Rami Rabia', 'Penalty', 2)])])[1].push[0].title + run([fx(0, 0), fx(0, 1, [ev(45, 2, 'Rami Rabia', 'Penalty', 2)])])[1].push[0].body, /45\+2.*ركلة جزاء/s);
});
test('الأحداث ناقصة عن النتيجة: الهدافين ما ينعرضون لين تكتمل', () => assert.deepEqual(run([fx(0, 0), fx(0, 2, [ev(9, 2, 'Rami Rabia')])])[1].st.g, []));
test('ركلات الترجيح وضايعة الجزاء مب أهداف', () => {
  const p = { ...ev(120, 2, 'Rami Rabia', 'Penalty'), comments: 'Penalty Shootout' };
  assert.deepEqual(run([fx(0, 0), fx(0, 0, [p, ev(50, 2, 'Rami Rabia', 'Missed Penalty')])])[1], { st: { ...run([fx(0, 0), fx(0, 0)])[1].st }, push: [] });
});
test('ربط المباراة: النصر السعودي مب الإماراتي، والوقت لازم يطابق', () => {
  const f = fx(0, 0), sa = { id: 's', home: 'nk', away: 'sh', league: 'l', t: KO }, ae = { id: 'e', home: 'nu', away: 'ain', league: 'l', t: KO };
  const with_ = (country: string, id: number, name: string, away = 'Nobody'): Fixture => ({ ...f, league: { country }, teams: { home: { id, name }, away: { id: 99, name: away } } });
  assert.equal(pair(f, [m], T)?.id, 'x1'); assert.equal(pair(f, [{ ...m, t: KO + 2 * 36e5 }], T), null);
  assert.equal(pair(with_('United-Arab-Emirates', 55, 'Al Nasr', 'Al Ain'), [sa, ae], T)?.id, 'e');
  assert.equal(pair(with_('World', 2939, 'Al-Nassr'), [sa, ae], T)?.id, 's');
  assert.equal(pair(with_('Oman', 77, 'Al Nasr', 'Dhofar'), [sa, ae], T), null);
});
test('الأسماء', () => {
  const L: [string, string][] = [['ahmed-ali', 'أحمد علي'], ['adel-ali', 'عادل علي'], ['joao-pedro', 'جواو بيدرو']];
  assert.equal(arabic('A. Ali', L), ''); assert.equal(arabic('Ahmed Ali', L), 'أحمد علي'); assert.equal(arabic('João Pedro', L), 'جواو بيدرو'); assert.equal(arabic('', L), '');
  assert.equal(li('العين'), 'للعين'); assert.equal(li('شباب الأهلي'), 'لشباب الأهلي');
});
test('الاسم بكتابة ثانية نعرفه، ولو في لاعبين يشبهونه ما نكتب شي', () => {
  const L: [string, string][] = [['rami-rabia', 'رامي ربيعة'], ['giorgos-giakoumakis', 'جياكوماكيس'], ['hussein-nagm', 'حسين نجم'], ['hussein-naaim', 'حسين نعيم'], ['ayman-el-hassouni', 'أيمن الحسوني'], ['ayman-dairani', 'أيمن ديراني'], ['mohammed-marran', 'محمد مران'], ['mahmoud-ali', 'محمود علي'], ['salem-saad', 'سالم سعد'], ['salim-saad', 'سليم سعد']];
  const a = (n: string) => arabic(n, L);
  assert.deepEqual(['Ramy Rabia', 'Georgios Giakoumakis', 'Hussein Najm', 'Aymane El Hassouni', 'Mohammed Maran'].map(a), ['رامي ربيعة', 'جياكوماكيس', 'حسين نجم', 'أيمن الحسوني', 'محمد مران']);
  assert.deepEqual(['Mohamed Ali', 'Saleem Saad', 'Hussein Nadim', 'Ahmed Rabia', 'S. Saad'].map(a), ['', '', '', '', '']);
});

test('الوقت بدل الضايع ما ينقلب في العنوان', () => {
  const r = run([fx(0, 0), fx(0, 1, [ev(90, 2, 'Rami Rabia', 'Normal Goal', 4)])]);
  assert.equal(r[1].push[0].title, 'هدف للعين في الدقيقة \u200e90+4\u200e');
});
test('الاسم الكامل لما نضيفه للقائمة', () => {
  const kalba: [string, string][] = [['neto', 'نيتو'], ['guilherme-biro', 'غيلهيرم بيرو']];
  assert.equal(arabic('Antônio Fialho De Carvalho Neto', kalba), '');
  assert.equal(arabic('Antônio Fialho De Carvalho Neto', [...kalba, ['antonio-fialho-de-carvalho-neto', 'نيتو']]), 'نيتو');
});
test('لاعب من التشكيلة: بالاسم، أو برقم قميصه لو كلمة من اسمه تطابق', () => {
  const l: [string, string, number?][] = [['waleed-rashid-al-mehrizi', 'وليد راشد المحرزي', 23], ['neto', 'نيتو', 41], ['juan-bezerra', 'خوان بيزيرا', 55], ['a-b', 'x', 7], ['c-d', 'y', 7]];
  assert.equal(player('Waleed Al Mahrezi', 23, l), 'وليد راشد المحرزي'); assert.equal(player('Neto', null, l), 'نيتو');
  assert.equal(player('Waleed Al Mahrezi', 55, l), ''); assert.equal(player('Somebody Else', 55, l), ''); assert.equal(player('Zed', 7, l), '');
});
test('هدفين مع بعض وتفاصيلهم ما وصلت: الهدافين اللي نعرفهم يتمون', () => {
  const a = [ev(9, 2, 'Rami Rabia')], r = run([fx(0, 0), fx(0, 1, a), fx(1, 2, a), fx(1, 2, a)]);
  assert.deepEqual(r.map(x => x.st.g.length), [0, 1, 1, 1]);
});
test('الإلغاء وقت التوفير: ما ننطر 4 لفات بطيئة، ورجعة لحظة ما ترسل شي', () => {
  const g = [ev(9, 2, 'Rami Rabia')], go = (l: ReturnType<typeof fx>[], gap: number) => { let s: any = null, t = 1e12; return l.map(f => { const r = step(s, f, { m, T, N, hold: 4 }, t += gap); s = r.st; return r.push.length; }); };
  assert.deepEqual(go([fx(0, 0), fx(0, 1, g), fx(0, 0), fx(0, 0)], 27e4), [0, 1, 0, 1]);
  assert.deepEqual(go([fx(0, 0), fx(0, 1, g), fx(0, 0), fx(0, 1, g), fx(0, 0), fx(0, 0)], 6e4), [0, 1, 0, 0, 0, 0]);
});
