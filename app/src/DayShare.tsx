import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import React, { ComponentRef, useMemo, useRef, useState } from 'react';
import { PixelRatio, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useApp } from './app-context';
import { BAR, C } from './config';
import { chs, Day, Match, sameCh, shown, st, word } from './model';
import { dayText, timed } from './post';
import { NATIVE } from './Share';
import { ap, hm, longDay, tzName } from './time';
import { Btn, Chip, END as LEFT, Icon, LeagueLogo, Score, Status, T, TeamCrest } from './ui';

const BG = require('../assets/watch/card.jpg');
/** يوم عادي: عمود واحد والقنوات على الجنب. يوم زحمة: عمودين، والقنوات في سطر تحت المباراة مثل القائمة. دايماً صورة وحدة.
 *  W العرض، TOP الرأس (نص ساعة)، Q تكبير الساعة، CY مركزها، BAND عنوان البطولة، ROW أقل وأكثر ارتفاع للسطر، CW عرض العمود */
const ONE = { W: 432, TOP: 178, Q: 1.27, CY: -21.8, BAND: 27, GAP: 8, ROW: [30, 46], CW: 408, MIN: 540, MAX: 768, two: false, name: 12.5, time: 16, ap: 9.5, crest: 25, head: [25, 16, 21, 9] };
const TWO = { W: 690, TOP: 228, Q: 1.93, CY: -81, BAND: 32, GAP: 10, ROW: [32, 42], CW: 328, MIN: 0, MAX: 1490, two: true, name: 14.5, time: 17.5, ap: 10, crest: 26, head: [25, 17, 22, 8] };
type Mode = typeof ONE;
/** قياس الستوري 9:16 (1080 في 1920). SAFE فوق وتحت: المكان اللي يغطيه سناب وانستا، فيه الساعة والخلفية بس */
const ST = { ...ONE, H: 768, SAFE: 102, Q: 1.27, CY: -96, HEAD: 54, FOOT: 24, BAND: 26, GAP: 7, ROW: [30, 44], name: 13.5, time: 16, ap: 9.5, crest: 24 };
const CHS = 19.5, STR = 25, SP = 4;
const END = 38, CH = 24, COL = 88, STRIP = 29;

/** كل مباراة بطاقة بيضا بروحها داخل إطار دوريها، وقنواتها على لون أزرق فاتح. PAD حول البطاقات وبينها، R دوران زواياها */
const PANEL = '#4A8FAC', TINT = '#CBE1EB', PAD = 5, R = 8;
type Block = { id: string; x: Match[]; /** القنوات: وحدة للبطولة كلها، أو لكل مباراة */ one: boolean; cs: string[][] };
type Column = { b: Block[]; row: number };
type Plan = { z: Mode; cols: Column[]; h: number };
const strip = (c: string[]) => Math.ceil(c.length / 3) * STRIP;
const rowH = (z: Mode, b: Block, i: number, row: number) => (z.two ? row : b.one ? Math.max(row, (b.cs[0].length * CH + 8) / b.x.length) : Math.max(row, b.cs[i].length * CH + 8));
const blockH = (z: Mode, b: Block, row: number) => z.BAND + (b.x.length + 1 + (z.two && b.one && b.cs[0].length ? 1 : 0)) * PAD + b.x.reduce((n, _, i) => n + rowH(z, b, i, row), 0) + (z.two ? b.cs.reduce((n, c) => n + strip(c), 0) : 0);
const sum = (z: Mode, bs: Block[], row: number) => bs.reduce((n, b) => n + blockH(z, b, row) + z.GAP, -z.GAP);

/** ترتيب اليوم في صورة وحدة: البطولة الأهم أول */
export function plan(d: Day, now: number): Plan {
  const by = new Map<string, Match[]>(), top = (x: Match[]) => Math.max(...x.map(m => m.power));
  d.ord.forEach(m => by.set(m.league, [...(by.get(m.league) ?? []), m]));
  const mk = (id: string, x: Match[]): Block => {
    // المباراة المنتهية ما نكتب قناتها
    const on = x.filter(m => st(m, d.raw.built, now) !== 'ft'), one = on.length === x.length && sameCh(x), list = (m: Match) => (on.includes(m) ? chs(m, d.raw) : []);
    return { id, x, one, cs: one ? [list(x[0])] : x.map(list) };
  };
  const L = [...by].sort(([, a], [, z]) => top(z) - top(a) || a[0].t - z[0].t), all = L.map(([id, x]) => mk(id, x)), pad = (z: Mode) => z.TOP + END + 6;
  const grow = (z: Mode, b: Block[], room: number) => { let row = z.ROW[1]; while (row > z.ROW[0] && sum(z, b, row) > room) row -= 0.5; return row; };
  if (sum(ONE, all, ONE.ROW[0]) <= ONE.MAX - pad(ONE)) {
    const row = grow(ONE, all, ONE.MAX - pad(ONE));
    return { z: ONE, cols: [{ b: all, row }], h: Math.max(ONE.MIN, sum(ONE, all, row) + pad(ONE)) };
  }
  // عمودين متقاربين: بطولة أطول من نص الجدول تنقسم على العمودين، والباقي الأطول أول في العمود الأقصر
  const z = TWO, r0 = z.ROW[0], half = sum(z, all, r0) / 2;
  const parts = L.flatMap(([id, x]) => { const n = Math.ceil(x.length / 2); return x.length > 1 && blockH(z, mk(id, x), r0) > half * 1.1 ? [mk(id, x.slice(0, n)), mk(id, x.slice(n))] : [mk(id, x)]; });
  const c: Block[][] = [[], []], rank = new Map(parts.map((b, i) => [b, i]));
  [...parts].sort((a, b) => blockH(z, b, r0) - blockH(z, a, r0)).forEach(b => c[sum(z, c[0], r0) <= sum(z, c[1], r0) ? 0 : 1].push(b));
  c.forEach(x => x.sort((a, b) => rank.get(a)! - rank.get(b)!));
  if (c[1].includes(parts[0])) c.reverse();
  const tall = Math.max(...c.map(b => sum(z, b, grow(z, b, z.MAX - pad(z)))));
  // العمود الأقصر أسطره أوسع شوي عشان ينتهي العمودين على نفس الخط
  const cols = c.map(b => ({ b, row: r0 + Math.max(0, tall - sum(z, b, r0)) / Math.max(1, b.reduce((n, x) => n + x.x.length, 0)) }));
  return { z, cols, h: tall + pad(z) };
}

/** أسماء الأندية كلها بنفس الحجم ونفس السمك وكاملة على سطر واحد: نقيس كل اسم، وأطول مباراة تحدد حجم الكل.
 *  EM عرض الاسم لكل وحدة خط، IN حشوة السطر، MID عرض الوقت، GP بين الشعار والاسم، والفراغ بين الاسم والوقت */
type EM = Record<string, number>;
const IN = 5, MID = 55, GP = 5, AIR = 3;
const names = (d: Day) => [...new Set(d.ord.flatMap(m => [d.raw.teams[m.home].ar, d.raw.teams[m.away].ar]))];
const chCol = (p: Plan) => !p.z.two && p.cols[0].b.some(b => b.cs.some(c => c.length));
/** المساحة لاسمين المباراة مع بعض */
const room = (z: Mode, b: Block, col: boolean) => z.CW - PAD * 2 - (col ? COL + (b.one ? PAD : 0) : 0) - 2 * (IN + z.crest + GP + AIR) - MID;
const nameSize = (p: Plan, d: Day, em: EM) => Math.min(p.z.name, ...p.cols.flatMap(c => c.b.flatMap(b => b.x.map(m => (room(p.z, b, chCol(p)) * 0.98) / (em[d.raw.teams[m.home].ar] + em[d.raw.teams[m.away].ar])))));
function Measure({ d, on }: { d: Day; on: (em: EM) => void }) {
  const L = useMemo(() => names(d), [d]), got = useRef<EM>({});
  return (
    <View style={{ position: 'absolute', width: 2000, opacity: 0, alignItems: 'flex-start' }} pointerEvents="none" aria-hidden>
      {L.map(x => <Text key={x} numberOfLines={1} maxFontSizeMultiplier={1.12} style={{ fontFamily: 'Alexandria_700Bold', fontSize: 50 }} onLayout={e => { got.current[x] = e.nativeEvent.layout.width / 50; if (L.every(y => got.current[y])) on({ ...got.current }); }}>{x}</Text>)}
    </View>
  );
}

function Line({ m, d, h, k, z, em, S, R2 }: { m: Match; d: Day; h: number; k: number; z: Mode; em: EM; S: number; /** المساحة للاسمين */ R2: number }) {
  const { now } = useApp(), s = st(m, d.raw.built, now), sh = shown(m, s);
  // الوقت في النص، وما يتحرك إلا لو اسم أطول من نصيبه
  const need = [m.home, m.away].map(x => em[d.raw.teams[x].ar] * S * 1.02), half = R2 / 2;
  const own = need[0] > half ? [need[0], R2 - need[0]] : need[1] > half ? [R2 - need[1], need[1]] : [half, half];
  const side = (i: 0 | 1) => {
    const t = d.raw.teams[i ? m.away : m.home];
    return (
      <View style={{ width: (z.crest + GP + own[i]) * k, flexDirection: i ? 'row-reverse' : 'row', alignItems: 'center', gap: GP * k }}>
        <TeamCrest t={t} s={z.crest * k} />
        <View style={{ width: own[i] * k }}><T s={S * k} w={700} c={C.ink} lh={Math.round(z.name * 1.45 * k)} n={1} style={i ? LEFT : undefined}>{t.ar}</T></View>
      </View>
    );
  };
  return (
    <View style={{ height: h * k, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      {side(0)}
      <View style={{ width: MID * k, alignItems: 'center' }}>
        {sh ? <><Score v={m.score!} s={(z.time - 1) * k} />{s === 'live' ? <Status s={s} label={word(m, s)} size={7.5 * k} /> : m.pens ? <T s={7.5 * k} w={500} c={C.soft} lh={11 * k} mid>{`ترجيح ${m.pens[0]} - ${m.pens[1]}`}</T> : null}</>
          : s === 'up' ? <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 * k }}><T num s={z.time * k} lh={z.time * 1.3 * k} c={C.em}>{hm(m.c)}</T><T s={z.ap * k} w={600} c={C.soft} lh={z.ap * 1.55 * k}>{ap(m.c)}</T></View>
            : <T s={(z.two ? 9.5 : 8.5) * k} w={600} c={C.soft} lh={(z.two ? 13 : 12) * k} mid>{word(m, s)}</T>}
      </View>
      {side(1)}
    </View>
  );
}
export function DayCard({ p, d, w, em }: { p: Plan; d: Day; w: number; em: EM }) {
  const { now } = useApp(), { z } = p, k = w / z.W, col = chCol(p), S = nameSize(p, d, em), ck = (z.two ? 0.88 : 0.76) * k, [ic, s1, s2, y] = z.head;
  const one = (x: string) => (x === 'na' ? <T key={x} s={(z.two ? 11 : 9.5) * k} w={500} c={C.soft} lh={(z.two ? 17 : 15) * k} mid>لم تُعلن القناة</T> : <Chip key={x} x={d.raw.channels[x]} k={ck} wide={(z.two ? 90 : COL - 10) * k} uni />);
  const side = (c: string[]) => <View style={{ width: COL * k, alignItems: 'center', justifyContent: 'center', gap: 3 * k, backgroundColor: TINT }}>{c.map(one)}</View>;
  const under = (c: string[], all?: boolean) => (c.length ? <View style={{ height: strip(c) * k, paddingHorizontal: 7 * k, flexDirection: 'row', alignItems: 'center', gap: 8 * k, backgroundColor: TINT }}><Icon n="tv" s={14 * k} c={C.soft} />{all && <T s={10.5 * k} w={600} c={C.soft} lh={16 * k}>لكل المباريات</T>}<View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 5 * k }}>{c.map(one)}</View></View> : null);
  const block = (b: Block, row: number) => (
    <View key={b.x[0].id} style={{ borderRadius: 12 * k, overflow: 'hidden', backgroundColor: PANEL }}>
      <LinearGradient colors={BAR} start={{ x: 1, y: 0 }} end={{ x: 0, y: 0 }} style={{ height: z.BAND * k, paddingHorizontal: 9 * k, flexDirection: 'row', alignItems: 'center', gap: 7 * k }}><LeagueLogo raw={d.raw} id={b.id} s={(z.two ? 0.86 : 0.74) * k} /><T s={(z.two ? 14 : 12.5) * k} w={600} c="#fff" lh={(z.two ? 22 : 20) * k} fit style={{ flexShrink: 1 }}>{d.raw.leagues[b.id].ar}</T></LinearGradient>
      <View style={{ flexDirection: 'row', padding: PAD * k, gap: PAD * k }}>
        <View style={{ flex: 1, gap: PAD * k }}>{b.x.map((m, j) => (
          <View key={m.id} style={{ backgroundColor: '#fff', borderRadius: R * k, overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1, paddingHorizontal: IN * k }}><Line m={m} d={d} h={rowH(z, b, j, row)} k={k} z={z} em={em} S={S} R2={room(z, b, col)} /></View>
              {col && !b.one && side(b.cs[j])}
            </View>
            {z.two && !b.one && under(b.cs[j])}
          </View>))}
        </View>
        {col && b.one && <View style={{ borderRadius: R * k, overflow: 'hidden', flexDirection: 'row' }}>{side(b.cs[0])}</View>}
      </View>
      {z.two && b.one && b.cs[0].length > 0 && <View style={{ marginHorizontal: PAD * k, marginBottom: PAD * k, borderRadius: R * k, overflow: 'hidden' }}>{under(b.cs[0], b.x.length > 1)}</View>}
    </View>
  );
  return (
    <View style={{ width: w, height: p.h * k, overflow: 'hidden', backgroundColor: '#0D3E56' }}>
      <Image source={BG} contentFit="fill" style={{ position: 'absolute', width: 360 * z.Q * k, height: 640 * z.Q * k, left: ((z.W - 360 * z.Q) / 2) * k, top: (z.CY - 248 * z.Q) * k }} />
      <View style={{ height: z.TOP * k, paddingTop: y * k, alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 * k }}><Image source={require('../assets/icon.png')} style={{ width: ic * k, height: ic * k, borderRadius: 7 * k }} /><T s={s1 * k} w={600} c="#fff" lh={26 * k}>جدول المباريات</T></View>
        <T s={s2 * k} w={700} c="#fff" lh={31 * k} mid>{longDay(d.raw.date)}</T>
      </View>
      <View style={{ height: (p.h - z.TOP - END) * k, paddingHorizontal: 12 * k, flexDirection: 'row', justifyContent: 'space-between', alignItems: z.two ? 'flex-start' : 'center' }}>
        {p.cols.map((c, i) => <View key={i} style={{ width: z.CW * k, gap: z.GAP * k }}>{c.b.map(b => block(b, c.row))}</View>)}
      </View>
      <View style={{ height: END * k, paddingHorizontal: 16 * k, flexDirection: 'row', alignItems: 'center', justifyContent: timed(d, now) ? 'space-between' : 'center' }}>
        {timed(d, now) && <T s={(z.two ? 13 : 10.5) * k} w={500} c={C.sky} lh={(z.two ? 20 : 17) * k}>{`المواعيد ${tzName()}`}</T>}
        <T s={(z.two ? 13 : 10.5) * k} w={500} c={C.sky} lh={(z.two ? 20 : 17) * k} style={{ writingDirection: 'ltr' }}>el3azy.com/jadwal</T>
      </View>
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
export function pages(ms: Match[], d: Day, now: number, em: EM): Page[] {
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
export function best(d: Day, now: number, em: EM) {
  const out: Match[] = [], by = [...d.ord].sort((a, b) => b.power - a.power || a.t - b.t), t = (n: number) => by.filter(m => tier(m.league, d) === n);
  const add = (L: Match[], n: number) => { const no = new Set<string>(); for (const m of L) { if (n <= 0 || out.length >= 8) return; if (out.includes(m) || no.has(m.league)) continue; if (pH(groups([...out, m], d, now, em), ST.ROW[0]) <= FREE - MORE) { out.push(m); n--; } else no.add(m.league); } };
  add(t(0), 3); add(t(1), 2); add(t(2), 8); add(by, 8);
  return out;
}
export function StoryCard({ p, d, w, em, n, of, top, rest }: { p: Page; d: Day; w: number; em: EM; n: number; of: number; /** أهم المباريات */ top?: boolean; /** كم مباراة مب في الصور */ rest: number }) {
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
                <View style={{ flexDirection: 'row' }}><View style={{ flex: 1, paddingHorizontal: IN * k }}><Line m={m} d={d} h={(b.side ? sbH(b, j, p.row) : p.row) + p.ex} k={k} z={ST} em={em} S={p.S} R2={R2} /></View>{b.side && !b.one && side(b.cs[j])}</View>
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

/** نفس طريقة ShareView: البطاقة تنرسم كبيرة والمعاينة نسخة مصغرة منها، والصورة تطلع بعرض 2160 */
const BIG = 720;
export function DayShareView({ d, title }: { d: Day; title: string }) {
  const { width, height } = useWindowDimensions(), { now } = useApp(), p = useMemo(() => plan(d, now), [d, now]), ref = useRef<ComponentRef<typeof View>>(null), [err, setErr] = useState(''), [em, setEm] = useState<EM | null>(null), ok = !!em && names(d).every(x => em[x]);
  const [pick, setPick] = useState<'best' | 'all' | string[]>((globalThis as any).__pick ?? 'best'), [long, setLong] = useState(false), [pg, setPg] = useState(0);
  const P = useMemo(() => (ok && em ? pages(pick === 'best' ? best(d, now, em) : pick === 'all' ? d.ord : d.ord.filter(m => pick.includes(m.league)), d, now, em) : []), [ok, em, pick, d, now]);
  const W = p.z.W, w = Math.min(350, width - 40, ((height - 250) * W) / p.h), h = (w * p.h) / W, bh = (BIG * p.h) / W;
  if (ok && !long) {
    const lg = groups(d.ord, d, now, em!).map(g => g.id), pw = Math.min(250, ((height - (Array.isArray(pick) ? 385 : 335)) * 9) / 16), ph = (pw * 16) / 9, sel = (x: string) => Array.isArray(pick) && pick.includes(x);
    const tap = (x: string) => { const n = Array.isArray(pick) ? (pick.includes(x) ? pick.filter(y => y !== x) : [...pick, x]) : [x]; setPg(0); setPick(n.length ? n : 'best'); };
    const pill = (key: string, on: boolean, f: () => void, label: string, id?: string) => <Pressable key={key} onPress={f} style={{ height: 38, paddingHorizontal: 12, borderRadius: 19, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: on ? C.em : '#fff', borderWidth: 1, borderColor: on ? C.em : '#C9DCE6' }}>{id && <LeagueLogo raw={d.raw} id={id} s={0.72} />}<T s={13} w={600} c={on ? '#fff' : C.ink}>{label}</T></Pressable>;
    return (
      <View style={{ alignItems: 'center' }}>
        <T s={18} w={700} style={{ marginBottom: 12 }}>{title}</T>
        <View style={{ flexDirection: 'row', alignSelf: 'stretch', padding: 3, borderRadius: 14, backgroundColor: '#C4DAE5' }}>{([['best', 'أهم المباريات'], ['all', 'كل المباريات'], ['pick', 'اختر الدوريات']] as const).map(([v, t]) => { const on = v === (Array.isArray(pick) ? 'pick' : pick); return <Pressable key={v} onPress={() => { setPg(0); setPick(v === 'pick' ? [lg[0]] : v); }} style={{ flex: 1, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#fff' : undefined }}><T s={13} w={on ? 700 : 600} c={on ? C.em : C.soft}>{t}</T></Pressable>; })}</View>
        {Array.isArray(pick) && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: 'stretch', flexGrow: 0, marginHorizontal: -20, marginTop: 10 }} contentContainerStyle={{ gap: 7, paddingHorizontal: 20 }}>{lg.map(x => pill(x, sel(x), () => tap(x), d.raw.leagues[x].ar, x))}</ScrollView>}
        <View style={{ marginTop: 14, width: pw, height: ph, borderRadius: 18, overflow: 'hidden', boxShadow: '0 14px 30px #0b34483d' }}>{P[pg] && <StoryCard p={P[pg]} d={d} w={pw} em={em!} n={pg + 1} of={P.length} top={pick === 'best'} rest={d.ord.length - P.reduce((a, x) => a + x.b.reduce((c, g) => c + g.x.length, 0), 0)} />}</View>
        <View style={{ height: 26, flexDirection: 'row', alignItems: 'center', gap: 7 }}>{P.length > 1 && P.map((_, i) => <Pressable key={i} onPress={() => setPg(i)} style={{ width: i === pg ? 20 : 8, height: 8, borderRadius: 4, backgroundColor: i === pg ? C.em : '#A9C6D4' }} />)}</View>
        <Btn label="مشاركة" icon="share" onPress={() => {}} style={{ alignSelf: 'stretch', marginTop: 6 }} />
        {!!(globalThis as any).__flat && <View style={{ position: 'absolute', top: 0, left: 0 }}>{P.map((x, i) => <View key={i} testID={`st${i}`}><StoryCard p={x} d={d} w={540} em={em!} n={i + 1} of={P.length} top={pick === 'best'} rest={d.ord.length - P.reduce((a, x) => a + x.b.reduce((c, g) => c + g.x.length, 0), 0)} /></View>)}</View>}
      </View>
    );
  }
  const go = async () => {
    if (!ok) return;
    try {
      const r = PixelRatio.get(), uri = await captureRef(ref, { format: 'png', quality: 1, width: 2160 / r, height: (2160 * p.h) / W / r });
      if (NATIVE) return void (await NATIVE.share(uri.startsWith('file:') ? uri : 'file://' + uri, dayText(d, now), title));
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
    } catch { setErr('تعذّرت المشاركة. أعد المحاولة.'); }
  };
  return (
    <View style={{ alignItems: 'center' }}>
      {!ok && <Measure d={d} on={setEm} />}
      <T s={18} w={700} style={{ marginBottom: 14 }}>{title}</T>
      <View style={{ borderRadius: 18, overflow: 'hidden', boxShadow: '0 14px 30px #0b34483d' }}>
        <View style={{ width: w, height: h }}><View style={{ position: 'absolute', left: (w - BIG) / 2, top: (h - bh) / 2, transform: [{ scale: w / BIG }] }}><View ref={ref} collapsable={false}>{ok && <DayCard p={p} d={d} w={BIG} em={em} />}</View></View></View>
      </View>
      <Btn label="مشاركة" icon="share" onPress={go} style={{ alignSelf: 'stretch', marginTop: 16 }} />
      {!!err && <T s={13} mid style={{ marginTop: 8 }}>{err}</T>}
    </View>
  );
}
