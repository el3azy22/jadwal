import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import React, { ComponentRef, useMemo, useRef, useState } from 'react';
import { PixelRatio, Text, useWindowDimensions, View } from 'react-native';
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

/** نفس طريقة ShareView: البطاقة تنرسم كبيرة والمعاينة نسخة مصغرة منها، والصورة تطلع بعرض 2160 */
const BIG = 720;
export function DayShareView({ d, title }: { d: Day; title: string }) {
  const { width, height } = useWindowDimensions(), { now } = useApp(), p = useMemo(() => plan(d, now), [d, now]), ref = useRef<ComponentRef<typeof View>>(null), [err, setErr] = useState(''), [em, setEm] = useState<EM | null>(null), ok = !!em && names(d).every(x => em[x]);
  const W = p.z.W, w = Math.min(350, width - 40, ((height - 250) * W) / p.h), h = (w * p.h) / W, bh = (BIG * p.h) / W;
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
