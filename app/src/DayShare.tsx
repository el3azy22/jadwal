import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import React, { ComponentRef, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, PixelRatio, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useApp } from './app-context';
import { BAR, C } from './config';
import { chs, Day, Match, sameCh, shown, st, word } from './model';
import { dayText, timed } from './post';
import { NATIVE } from './Share';
import { ap, hm, longDay, tzName } from './time';
import { Btn, Chip, END as LEFT, Icon, LeagueLogo, Score, Status, T, TeamCrest } from './ui';

const BG = require('../assets/watch/card.jpg');
/** جدول اليوم صور بقياس الستوري 9:16. SAFE فوق وتحت (250 من 1920): المكان اللي يغطيه سناب وانستا، فيه الساعة والخلفية والتذييل بس.
 *  W العرض، H الارتفاع، Q تكبير الساعة، CY مركزها، HEAD العنوان، FOOT التذييل، BAND عنوان البطولة، ROW أقل وأكثر ارتفاع للسطر، CW عرض البطاقات */
const ST = { W: 432, H: 768, SAFE: 102, Q: 1.27, CY: -96, HEAD: 54, FOOT: 24, BAND: 26, GAP: 7, ROW: [30, 44], CW: 408, name: 13.5, time: 16, ap: 9.5, crest: 24 };
/** كل مباراة بطاقة بيضا داخل إطار دوريها، وقنواتها على أزرق فاتح. SP حول البطاقات، R زواياها، COL عرض القنوات على الجنب، CHS ارتفاع القناة فيه، STR سطر القنوات تحت المباراة */
const PANEL = '#4A8FAC', TINT = '#CBE1EB', SP = 4, R = 8, COL = 88, CHS = 19.5, STR = 25;

/** أسماء الأندية في الصورة كلها بنفس الحجم ونفس السمك وكاملة على سطر واحد: نقيس كل اسم، وأطول مباراة تحدد حجم الكل.
 *  EM عرض الاسم لكل وحدة خط، IN حشوة السطر، MID عرض الوقت، GP بين الشعار والاسم، AIR بين الاسم والوقت */
type EM = Record<string, number>;
const IN = 5, MID = 55, GP = 5, AIR = 3;
const names = (d: Day) => [...new Set(d.ord.flatMap(m => [d.raw.teams[m.home].ar, d.raw.teams[m.away].ar]))];
function Measure({ d, on }: { d: Day; on: (em: EM) => void }) {
  const L = useMemo(() => names(d), [d]), got = useRef<EM>({});
  return (
    <View style={{ position: 'absolute', width: 2000, opacity: 0, alignItems: 'flex-start' }} pointerEvents="none" aria-hidden>
      {L.map(x => <Text key={x} numberOfLines={1} maxFontSizeMultiplier={1.12} style={{ fontFamily: 'Alexandria_700Bold', fontSize: 50 }} onLayout={e => { got.current[x] = e.nativeEvent.layout.width / 50; if (L.every(y => got.current[y])) on({ ...got.current }); }}>{x}</Text>)}
    </View>
  );
}

function Line({ m, d, h, k, em, S, R2 }: { m: Match; d: Day; h: number; k: number; em: EM; S: number; /** المساحة للاسمين */ R2: number }) {
  const { now } = useApp(), s = st(m, d.raw.built, now), sh = shown(m, s);
  // الوقت في النص، وما يتحرك إلا لو اسم أطول من نصيبه
  const need = [m.home, m.away].map(x => em[d.raw.teams[x].ar] * S * 1.02), half = R2 / 2;
  const own = need[0] > half ? [need[0], R2 - need[0]] : need[1] > half ? [R2 - need[1], need[1]] : [half, half];
  const side = (i: 0 | 1) => {
    const t = d.raw.teams[i ? m.away : m.home];
    return (
      <View style={{ width: (ST.crest + GP + own[i]) * k, flexDirection: i ? 'row-reverse' : 'row', alignItems: 'center', gap: GP * k }}>
        <TeamCrest t={t} s={ST.crest * k} />
        <View style={{ width: own[i] * k }}><T s={S * k} w={700} c={C.ink} lh={Math.round(ST.name * 1.45 * k)} n={1} style={i ? LEFT : undefined}>{t.ar}</T></View>
      </View>
    );
  };
  return (
    <View style={{ height: h * k, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {side(0)}
      <View style={{ width: MID * k, alignItems: 'center' }}>
        {sh ? <><Score v={m.score!} s={(ST.time - 1) * k} />{s === 'live' ? <Status s={s} label={word(m, s)} size={7.5 * k} /> : m.pens ? <T s={7.5 * k} w={500} c={C.soft} lh={11 * k} mid>{`ترجيح ${m.pens[0]} - ${m.pens[1]}`}</T> : null}</>
          : s === 'up' ? <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 * k }}><T num s={ST.time * k} lh={ST.time * 1.3 * k} c={C.em}>{hm(m.c)}</T><T s={ST.ap * k} w={600} c={C.soft} lh={ST.ap * 1.55 * k}>{ap(m.c)}</T></View>
            : <T s={8.5 * k} w={600} c={C.soft} lh={12 * k} mid>{word(m, s)}</T>}
      </View>
      {side(1)}
    </View>
  );
}
type SB = { id: string; x: Match[]; one: boolean; cs: string[][]; /** القنوات على الجنب، وإلا في سطر تحت */ side: boolean };
type Page = { b: SB[]; row: number; /** توسعة كل سطر لين تمتلي الصورة */ ex: number; S: number };
const inner = ST.CW - SP * 2 - 2 * (IN + ST.crest + GP + AIR) - MID;
const sbH = (b: SB, i: number, row: number) => (b.side ? Math.max(row, ((b.one ? b.cs[0].length : b.cs[i].length) * CHS + 6) / (b.one ? b.x.length : 1)) : row + (!b.one && b.cs[i].length ? STR : 0));
const bH = (b: SB, row: number) => ST.BAND + SP * (b.x.length + 1) + b.x.reduce((n, _, i) => n + sbH(b, i, row), 0) + (!b.side && b.one && b.cs[0].length ? STR + SP : 0);
const pH = (b: SB[], row: number) => b.reduce((n, x) => n + bH(x, row) + ST.GAP, -ST.GAP);
/** المباريات تخلص قبل المنطقة المغطاة، والتذييل الصغير أول سطر فيها */
const FREE = ST.H - ST.SAFE * 2 - ST.HEAD + 2;
/** ترتيب الدوريات في الستوري: الإماراتي، السعودي وآسيا، العالمية، باقي العربية */
const tier = (id: string, d: Day) => (id === '301' || /UNITED ARAB EMIRATES: .*Cup|UAE/.test(id) ? 0 : id === '307' || /SAUDI ARABIA: .*Cup|AFC/.test(id) ? 1 : d.raw.leagues[id].group === 'world' ? 2 : 3);
const groups = (ms: Match[], d: Day, now: number, em: EM): SB[] => {
  const by = new Map<string, Match[]>(), top = (x: Match[]) => Math.max(...x.map(m => m.power)), w = (m: Match) => em[d.raw.teams[m.home].ar] + em[d.raw.teams[m.away].ar];
  d.ord.filter(m => ms.includes(m)).forEach(m => by.set(m.league, [...(by.get(m.league) ?? []), m]));
  return [...by].sort(([i, a], [j, z]) => tier(i, d) - tier(j, d) || top(z) - top(a) || a[0].t - z[0].t).map(([id, x]) => {
    const on = x.filter(m => st(m, d.raw.built, now) !== 'ft'), one = on.length === x.length && sameCh(x), all = x.map(m => (on.includes(m) ? chs(m, d.raw) : [])), cs = one ? [all[0]] : all, n = Math.max(...cs.map(c => c.length));
    const fit = ((inner - COL - SP) * 0.98) / Math.max(...x.map(w)) >= 11.8;
    return { id, x, one, cs, side: n > 0 && fit && (one ? n * CHS + 6 <= x.length * (ST.ROW[0] + SP) + 12 : n <= 2) };
  });
};
/** سطر «و36 مباراة أخرى» تحت المباريات */
const MORE = 30;
const others = (n: number) => { const k = n % 100; return `${n === 1 ? 'ومباراة أخرى' : n === 2 ? 'ومباراتان أخريان' : k >= 3 && k <= 10 ? `و${n} مباريات أخرى` : `و${n} مباراة أخرى`} في تطبيق جدول المباريات`; };
/** الصور بترتيب الأهمية، والدوري ما ينقطع إلا لو أطول من صورة كاملة. العالمية والعربية ما تختلط في صورة إلا لو دخلت المجموعة كلها */
function pages(ms: Match[], d: Day, now: number, em: EM): Page[] {
  const r0 = ST.ROW[0], free = ms.length < d.ord.length ? FREE - MORE : FREE, fam = (b: SB) => Math.max(1, tier(b.id, d));
  const all = groups(ms, d, now, em).flatMap(g => {
    let cut = [g];
    for (let n = 2; cut.some(b => bH(b, r0) > free) && n <= g.x.length; n++) { const s = Math.ceil(g.x.length / n); cut = Array.from({ length: n }, (_, i) => g.x.slice(i * s, i * s + s)).filter(x => x.length).flatMap(x => groups(x, d, now, em)); }
    return cut;
  });
  const P: SB[][] = [];
  all.forEach((b, i) => {
    const at = P[P.length - 1], next = at && fam(all[i - 1]) !== fam(b) ? all.filter(x => fam(x) === fam(b)) : [b];
    if (at && pH([...at, ...next], r0) <= free) at.push(b); else P.push([b]);
  });
  return P.map(b => {
    let row = ST.ROW[1]; while (row > r0 && pH(b, row) > free) row -= 0.5;
    const S = Math.min(ST.name, ...b.flatMap(g => g.x.map(m => ((inner - (g.side ? COL + (g.one ? SP : 0) : 0)) * 0.98) / (em[d.raw.teams[m.home].ar] + em[d.raw.teams[m.away].ar]))));
    const ex = Math.max(0, Math.min(9, (free - pH(b, row)) / b.reduce((n, g) => n + g.x.length, 0)));
    return { b, row, ex, S };
  });
}
/** أهم المباريات في صورة وحدة: الإماراتي أول (3)، ثم السعودي وآسيا (2)، ثم أقوى العالمية، والباقي يملي المكان */
function best(d: Day, now: number, em: EM) {
  // نفس الأهمية: اللي قناتها معروفة أول
  const hasCh = (m: Match) => chs(m, d.raw)[0] !== 'na', out: Match[] = [];
  const by = [...d.ord].sort((a, b) => b.power - a.power || Number(hasCh(b)) - Number(hasCh(a)) || a.t - b.t), t = (n: number) => by.filter(m => tier(m.league, d) === n);
  const add = (L: Match[], n: number) => { const no = new Set<string>(); for (const m of L) { if (n <= 0 || out.length >= 8) return; if (out.includes(m) || no.has(m.league)) continue; if (pH(groups([...out, m], d, now, em), ST.ROW[0]) <= FREE - MORE) { out.push(m); n--; } else no.add(m.league); } };
  add(t(0), 3); add(t(1), 2); add(t(2), 8); add(by, 8);
  return out;
}
function StoryCard({ p, d, w, em, n, of, top, rest }: { p: Page; d: Day; w: number; em: EM; n: number; of: number; /** أهم المباريات */ top?: boolean; /** كم مباراة مب في الصور */ rest: number }) {
  const { now } = useApp(), k = w / ST.W;
  const one = (x: string) => (x === 'na' ? <T key={x} s={9.5 * k} w={500} c={C.soft} lh={15 * k} mid>لم تُعلن القناة</T> : <Chip key={x} x={d.raw.channels[x]} k={0.66 * k} wide={(COL - 10) * k} uni />);
  const side = (c: string[]) => <View style={{ width: COL * k, alignItems: 'center', justifyContent: 'center', gap: 3 * k, backgroundColor: TINT }}>{c.map(one)}</View>;
  const under = (c: string[], all?: boolean) => (c.length ? <View style={{ height: STR * k, paddingHorizontal: 7 * k, flexDirection: 'row', alignItems: 'center', gap: 6 * k, backgroundColor: TINT }}><Icon n="tv" s={13 * k} c={C.soft} />{all && <T s={9.5 * k} w={600} c={C.soft} lh={15 * k}>لكل المباريات</T>}<View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 5 * k }}>{c.map(one)}</View></View> : null);
  return (
    <View style={{ width: w, height: ST.H * k, overflow: 'hidden', backgroundColor: '#0D3E56' }}>
      <Image source={BG} contentFit="fill" style={{ position: 'absolute', width: 360 * ST.Q * k, height: 640 * ST.Q * k, left: ((ST.W - 360 * ST.Q) / 2) * k, top: (ST.CY - 248 * ST.Q) * k }} />
      <LinearGradient colors={['#0D3E5600', '#0D3E56']} style={{ position: 'absolute', left: 0, right: 0, top: 84 * k, height: 46 * k }} />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 130 * k, bottom: 0, backgroundColor: '#0D3E56' }} />
      <View style={{ marginTop: ST.SAFE * k, height: ST.HEAD * k, paddingHorizontal: 14 * k, flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
        <Image source={require('../assets/icon.png')} style={{ width: 42 * k, height: 42 * k, borderRadius: 11 * k }} />
        <View style={{ flex: 1 }}><T s={13 * k} w={600} c={C.sky} lh={20 * k}>جدول المباريات</T><T s={20 * k} w={700} c="#fff" lh={29 * k}>{longDay(d.raw.date)}</T></View>
        {(of > 1 || top) && <T s={13 * k} w={600} c={C.sky} lh={20 * k}>{of > 1 ? `${n} من ${of}` : 'أهم المباريات'}</T>}
      </View>
      <View style={{ height: (rest ? FREE - MORE : FREE) * k, paddingHorizontal: 12 * k, gap: ST.GAP * k }}>{p.b.map(b => { const R2 = inner - (b.side ? COL + (b.one ? SP : 0) : 0); return (
        <View key={b.x[0].id} style={{ borderRadius: 12 * k, overflow: 'hidden', backgroundColor: PANEL }}>
          <LinearGradient colors={BAR} start={{ x: 1, y: 0 }} end={{ x: 0, y: 0 }} style={{ height: ST.BAND * k, paddingHorizontal: 9 * k, flexDirection: 'row', alignItems: 'center', gap: 7 * k }}><LeagueLogo raw={d.raw} id={b.id} s={0.74 * k} /><T s={12.5 * k} w={600} c="#fff" lh={20 * k} fit style={{ flexShrink: 1 }}>{d.raw.leagues[b.id].ar}</T></LinearGradient>
          <View style={{ flexDirection: 'row', padding: SP * k, gap: SP * k }}>
            <View style={{ flex: 1, gap: SP * k }}>{b.x.map((m, j) => (
              <View key={m.id} style={{ backgroundColor: '#fff', borderRadius: R * k, overflow: 'hidden' }}>
                <View style={{ flexDirection: 'row' }}><View style={{ flex: 1, paddingHorizontal: IN * k }}><Line m={m} d={d} h={(b.side ? sbH(b, j, p.row) : p.row) + p.ex} k={k} em={em} S={p.S} R2={R2} /></View>{b.side && !b.one && side(b.cs[j])}</View>
                {!b.side && !b.one && under(b.cs[j])}
              </View>))}</View>
            {b.side && b.one && <View style={{ borderRadius: R * k, overflow: 'hidden', flexDirection: 'row' }}>{side(b.cs[0])}</View>}
          </View>
          {!b.side && b.one && b.cs[0].length > 0 && <View style={{ marginHorizontal: SP * k, marginBottom: SP * k, borderRadius: R * k, overflow: 'hidden' }}>{under(b.cs[0], b.x.length > 1)}</View>}
        </View>); })}</View>
      {rest > 0 && <View style={{ height: MORE * k, alignItems: 'center', justifyContent: 'center' }}><T s={13 * k} w={700} c="#fff" lh={20 * k}>{others(rest)}</T></View>}
      <View style={{ height: ST.FOOT * k, paddingHorizontal: 16 * k, flexDirection: 'row', alignItems: 'center', justifyContent: timed(d, now) ? 'space-between' : 'center' }}>
        {timed(d, now) && <T s={10.5 * k} w={500} c={C.sky} lh={17 * k}>{`المواعيد ${tzName()}`}</T>}
        <T s={10.5 * k} w={500} c={C.sky} lh={17 * k} style={{ writingDirection: 'ltr' }}>el3azy.com/jadwal</T>
      </View>
    </View>
  );
}

/** نفس طريقة ShareView: البطاقة تنرسم كبيرة والمعاينة نسخة مصغرة منها، والصورة تطلع بعرض 1440 */
const BIG = 720, OUT = 1440;
const px = (e: GestureResponderEvent) => e.nativeEvent.changedTouches?.[0]?.pageX ?? e.nativeEvent.pageX;
const TABS = [['best', 'أهم المباريات'], ['all', 'كل المباريات'], ['pick', 'اختر الدوريات']] as const;
export function DayShareView({ d, title }: { d: Day; title: string }) {
  const { width, height } = useWindowDimensions(), { now } = useApp(), [em, setEm] = useState<EM | null>(null), [err, setErr] = useState(''), busy = useRef(false);
  const ok = !!em && names(d).every(x => em[x]), refs = useRef<(ComponentRef<typeof View> | null)[]>([]), x0 = useRef(0);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('best'), [sel, setSel] = useState<string[]>([]), [at, setAt] = useState(0);
  const V = useMemo(() => {
    if (!ok || !em) return null;
    const lg = groups(d.ord, d, now, em).map(g => g.id), all = pages(d.ord, d, now, em);
    // يوم تكفيه صورة وحدة: ما في داعي للاختيار
    const tabs = all.length > 1, pick = sel.filter(x => lg.includes(x)), ids = pick.length ? pick : [lg[0]];
    const P = !tabs || tab === 'all' ? all : pages(tab === 'best' ? best(d, now, em) : d.ord.filter(m => ids.includes(m.league)), d, now, em);
    return { lg, tabs, ids, P, rest: d.ord.length - P.reduce((n, p) => n + p.b.reduce((c, g) => c + g.x.length, 0), 0) };
  }, [ok, em, d, now, tab, sel]);
  const n = V?.P.length ?? 1, i = Math.min(at, n - 1), picking = !!V?.tabs && tab === 'pick', together = n > 1 && !!NATIVE?.shareAll;
  const w = Math.min(300, width - 40, ((height - (picking ? 400 : 350)) * 9) / 16), h = (w * 16) / 9, bh = (BIG * 16) / 9;
  const open = (t: typeof tab) => { setAt(0); setTab(t); };
  const toggle = (x: string) => { const L = V!.ids, next = L.includes(x) ? L.filter(y => y !== x) : [...L, x]; if (next.length) { setAt(0); setSel(next); } };
  const go = async () => {
    if (!V || busy.current) return;
    busy.current = true; setErr('');
    try {
      const r = PixelRatio.get(), out: string[] = [];
      for (const j of together ? V.P.map((_, k) => k) : [i]) { const u = await captureRef(refs.current[j]!, { format: 'png', quality: 1, width: OUT / r, height: (OUT * 16) / 9 / r }); out.push(u.startsWith('file:') ? u : 'file://' + u); }
      if (together) await NATIVE!.shareAll!(out);
      else if (NATIVE) await NATIVE.share(out[0], dayText(d, now), title);
      else await Sharing.shareAsync(out[0], { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
    } catch { setErr('تعذّرت المشاركة. أعد المحاولة.'); } finally { busy.current = false; }
  };
  return (
    <View style={{ alignItems: 'center' }}>
      {!ok && <Measure d={d} on={setEm} />}
      <T s={18} w={700} style={{ marginBottom: 12 }}>{title}</T>
      {V?.tabs && <View accessibilityRole="tablist" style={{ flexDirection: 'row', alignSelf: 'stretch', padding: 3, borderRadius: 14, backgroundColor: '#C4DAE5', marginBottom: picking ? 10 : 14 }}>{TABS.map(([t, label]) => { const on = t === tab; return (
        <Pressable key={t} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => open(t)} style={{ flex: 1, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#fff' : undefined }}><T s={13} w={on ? 700 : 600} c={on ? C.em : C.soft}>{label}</T></Pressable>); })}</View>}
      {picking && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: 'stretch', flexGrow: 0, marginHorizontal: -20, marginBottom: 14 }} contentContainerStyle={{ gap: 7, paddingHorizontal: 20 }}>{V.lg.map(x => { const on = V.ids.includes(x); return (
        <Pressable key={x} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggle(x)} style={{ height: 40, paddingHorizontal: 12, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: on ? C.em : '#fff', borderWidth: 1, borderColor: on ? C.em : '#C9DCE6' }}><LeagueLogo raw={d.raw} id={x} s={0.72} /><T s={13} w={600} c={on ? '#fff' : C.ink}>{d.raw.leagues[x].ar}</T></Pressable>); })}</ScrollView>}
      <View style={{ borderRadius: 18, overflow: 'hidden', boxShadow: '0 14px 30px #0b34483d' }} onTouchStart={e => { x0.current = px(e); }} onTouchEnd={e => { const dx = px(e) - x0.current; if (Math.abs(dx) > 40) setAt(Math.max(0, Math.min(n - 1, i + (dx > 0 ? 1 : -1)))); }}>
        <View style={{ width: w, height: h, backgroundColor: '#0D3E56' }}>{V?.P.map((p, j) => (
          <View key={j} testID={`story${j}`} style={{ position: 'absolute', zIndex: j === i ? 1 : 0, left: (w - BIG) / 2, top: (h - bh) / 2, transform: [{ scale: w / BIG }] }}><View ref={v => { refs.current[j] = v; }} collapsable={false}><StoryCard p={p} d={d} w={BIG} em={em!} n={j + 1} of={n} top={V.tabs && tab === 'best'} rest={V.rest} /></View></View>))}</View>
      </View>
      {n > 1 && <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>{V!.P.map((_, j) => <Pressable key={j} accessibilityLabel={`الصورة ${j + 1}`} hitSlop={{ top: 8, bottom: 8 }} onPress={() => setAt(j)} style={{ paddingHorizontal: 4, paddingVertical: 8 }}><View style={{ width: j === i ? 20 : 8, height: 8, borderRadius: 4, backgroundColor: j === i ? C.em : '#A9C6D4' }} /></Pressable>)}</View>}
      <Btn label={together ? `مشاركة الصور (${n})` : n > 1 ? `مشاركة الصورة ${i + 1} من ${n}` : 'مشاركة'} icon="share" onPress={go} style={{ alignSelf: 'stretch', marginTop: n > 1 ? 6 : 16 }} />
      {!!err && <T s={13} mid style={{ marginTop: 8 }}>{err}</T>}
    </View>
  );
}
