import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { requireOptionalNativeModule } from 'expo';
import * as Sharing from 'expo-sharing';
import React, { ComponentRef, useMemo, useRef, useState } from 'react';
import { PixelRatio, ScrollView, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useApp } from './app-context';
import { BAR, C } from './config';
import { chs, Day, Match, sameCh, shown, st, word } from './model';
import { dayText, timed } from './post';
import { NATIVE } from './Share';
import { ap, cnt, hm, longDay, tzName } from './time';
import { Btn, Chip, LeagueLogo, Name, Score, Status, T, TeamCrest } from './ui';

const BG = require('../assets/watch/card.jpg');
/** مقاسات الصورة: عرضها 432 وطولها من 4:5 لين 9:16. الرأس نص ساعة، وتحته بطاقة لكل بطولة */
const W = 432, MAX = 768, MIN = 540, TOP = 178, END = 38, BAND = 27, GAP = 8;
/** ارتفاع سطر المباراة وارتفاع القناة في عمود القنوات */
const ROW = 30, ROOMY = 46, CH = 24, COL = 88;

type Block = { id: string; x: Match[]; /** القنوات: وحدة للبطولة كلها، أو لكل مباراة */ one: boolean; cs: string[][] };
type Page = { b: Block[]; row: number; h: number };
const rowH = (b: Block, i: number, row: number) => (b.one ? Math.max(row, (b.cs[0].length * CH + 8) / b.x.length) : Math.max(row, b.cs[i].length * CH + 8));
const blockH = (b: Block, row: number) => BAND + b.x.reduce((n, _, i) => n + rowH(b, i, row), 0);
const sum = (bs: Block[], row: number) => bs.reduce((n, b) => n + blockH(b, row) + GAP, 0);

/** توزيع البطولات على الصور: الأهم أول، والبطولة ما تنقسم إلا لو أكبر من صورة، والصور متقاربة في الطول */
export function pages(d: Day, now: number): Page[] {
  const by = new Map<string, Match[]>(), room = MAX - TOP - END;
  d.ord.forEach(m => by.set(m.league, [...(by.get(m.league) ?? []), m]));
  const top = (x: Match[]) => Math.max(...x.map(m => m.power));
  const mk = (id: string, x: Match[]): Block => {
    // المباراة المنتهية ما نكتب قناتها
    const on = x.filter(m => st(m, d.raw.built, now) !== 'ft'), one = on.length === x.length && sameCh(x), list = (m: Match) => (on.includes(m) ? chs(m, d.raw) : []);
    return { id, x, one, cs: one ? [list(x[0])] : x.map(list) };
  };
  const all = [...by].sort(([, a], [, z]) => top(z) - top(a) || a[0].t - z[0].t).flatMap(([id, x]) => {
    const out: Block[] = []; let part: Match[] = [];
    x.forEach(m => { if (part.length && blockH(mk(id, [...part, m]), ROW) + GAP > room) { out.push(mk(id, part)); part = []; } part.push(m); });
    return [...out, mk(id, part)];
  });
  // كل بطولة في أول صورة فيها مكان، عشان عدد الصور يكون أقل شي
  const fill = (cap: number) => all.reduce<Block[][]>((p, b) => { const l = p.find(x => sum([...x, b], ROW) <= cap); if (l) l.push(b); else p.push([b]); return p; }, []);
  const n = fill(room).length; let cap = room;
  while (cap > 60 && fill(cap - 10).length === n && all.every(b => blockH(b, ROW) + GAP <= cap - 10)) cap -= 10;
  return fill(cap).map(b => { let row = ROOMY; while (row > ROW && sum(b, row) > room) row -= 1; return { b, row, h: Math.max(MIN, Math.min(MAX, TOP + sum(b, row) + END)) }; });
}

function Line({ m, d, h, k }: { m: Match; d: Day; h: number; k: number }) {
  const { now } = useApp(), s = st(m, d.raw.built, now), sh = shown(m, s), V = s === 'ft' ? m.pens ?? m.score : null;
  const side = (i: 0 | 1) => {
    const t = d.raw.teams[i ? m.away : m.home], lost = !!V && V[i] < V[1 - i];
    return (
      <View style={{ flex: 1, minWidth: 0, flexDirection: i ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 * k }}>
        <TeamCrest t={t} s={25 * k} />
        <View style={{ flex: 1, minWidth: 0 }}><Name s={12.5 * k} w={lost ? 500 : 700} c={lost ? C.soft : C.ink} al={i ? 'end' : 'start'}>{t.ar}</Name></View>
      </View>
    );
  };
  return (
    <View style={{ flex: 1, height: h * k, flexDirection: 'row', alignItems: 'center', gap: 4 * k }}>
      {side(0)}
      <View style={{ width: 58 * k, alignItems: 'center' }}>
        {sh ? <><Score v={m.score!} s={15 * k} />{s === 'live' ? <Status s={s} label={word(m, s)} size={7.5 * k} /> : m.pens ? <T s={7.5 * k} w={500} c={C.soft} lh={11 * k} mid>{`ترجيح ${m.pens[0]} - ${m.pens[1]}`}</T> : null}</>
          : s === 'up' ? <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 * k }}><T num s={16 * k} lh={21 * k} c={C.em}>{hm(m.c)}</T><T s={9.5 * k} w={600} c={C.soft} lh={15 * k}>{ap(m.c)}</T></View>
            : <T s={8.5 * k} w={600} c={C.soft} lh={12 * k} mid>{word(m, s)}</T>}
      </View>
      {side(1)}
    </View>
  );
}
export function DayCard({ p, d, w, i, n }: { p: Page; d: Day; w: number; i: number; n: number }) {
  const { now } = useApp(), k = w / W, q = 1.27, cy = TOP - 22 - 140 * q, col = p.b.some(b => b.cs.some(c => c.length));
  const chips = (c: string[]) => <View style={{ gap: 3 * k, alignItems: 'center' }}>{c.map(x => (x === 'na' ? <T key={x} s={9.5 * k} w={500} c={C.soft} lh={15 * k} mid>لم تُعلن القناة</T> : <Chip key={x} x={d.raw.channels[x]} k={0.76 * k} wide={(COL - 10) * k} uni />))}</View>;
  return (
    <View style={{ width: w, height: p.h * k, overflow: 'hidden', backgroundColor: '#0D3E56' }}>
      <Image source={BG} contentFit="fill" style={{ position: 'absolute', width: 360 * q * k, height: 640 * q * k, left: ((W - 360 * q) / 2) * k, top: (cy - 248 * q) * k }} />
      <View style={{ height: TOP * k, paddingTop: 9 * k, alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 * k }}><Image source={require('../assets/icon.png')} style={{ width: 25 * k, height: 25 * k, borderRadius: 7 * k }} /><T s={16 * k} w={600} c="#fff" lh={26 * k}>جدول المباريات</T></View>
        <T s={21 * k} w={700} c="#fff" lh={31 * k} mid>{longDay(d.raw.date)}</T>
      </View>
      <View style={{ height: (p.h - TOP - END) * k, paddingHorizontal: 12 * k, gap: GAP * k, justifyContent: 'center' }}>
        {p.b.map(b => (
          <View key={b.id + b.x[0].id} style={{ borderRadius: 12 * k, overflow: 'hidden', backgroundColor: '#fff' }}>
            <LinearGradient colors={BAR} start={{ x: 1, y: 0 }} end={{ x: 0, y: 0 }} style={{ height: BAND * k, paddingHorizontal: 9 * k, flexDirection: 'row', alignItems: 'center', gap: 7 * k }}><LeagueLogo raw={d.raw} id={b.id} s={0.74 * k} /><T s={12.5 * k} w={600} c="#fff" lh={20 * k} fit style={{ flexShrink: 1 }}>{d.raw.leagues[b.id].ar}</T></LinearGradient>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1 }}>{b.x.map((m, j) => (
                <View key={m.id} style={{ flexDirection: 'row', paddingStart: 9 * k, paddingEnd: (col ? 6 : 9) * k, borderTopWidth: j ? k : 0, borderColor: C.line }}>
                  <Line m={m} d={d} h={rowH(b, j, p.row)} k={k} />
                  {col && !b.one && <View style={{ width: COL * k, marginEnd: -6 * k, marginStart: 6 * k, alignItems: 'center', justifyContent: 'center', backgroundColor: C.mist }}>{chips(b.cs[j])}</View>}
                </View>))}
              </View>
              {col && b.one && <View style={{ width: COL * k, alignItems: 'center', justifyContent: 'center', backgroundColor: C.mist }}>{chips(b.cs[0])}</View>}
            </View>
          </View>
        ))}
      </View>
      <View style={{ height: END * k, paddingHorizontal: 16 * k, flexDirection: 'row', alignItems: 'center', justifyContent: n > 1 || timed(d, now) ? 'space-between' : 'center' }}>
        {timed(d, now) && <T s={10.5 * k} w={500} c={C.sky} lh={17 * k}>{`المواعيد ${tzName()}`}</T>}
        {n > 1 && <T s={10.5 * k} w={600} c="#fff" lh={17 * k}>{`${i + 1} من ${n}`}</T>}
        <T s={10.5 * k} w={500} c={C.sky} lh={17 * k} style={{ writingDirection: 'ltr' }}>el3azy.com/jadwal</T>
      </View>
    </View>
  );
}

/** modules/day-share: كل الصور مرة وحدة. والصورة الوحدة من match-share */
const MANY = requireOptionalNativeModule<{ share(urls: string[], text: string, title: string): Promise<void> }>('DayShare');
/** نفس طريقة ShareView: البطاقة تنرسم كبيرة والمعاينة نسخة مصغرة منها، والصورة تطلع بعرض 2160 */
const BIG = 720;
export function DayShareView({ d, title }: { d: Day; title: string }) {
  const { width, height } = useWindowDimensions(), { now } = useApp(), P = useMemo(() => pages(d, now), [d, now]), refs = useRef<(ComponentRef<typeof View> | null)[]>([]), [err, setErr] = useState(''), busy = useRef(false);
  const n = P.length, tall = Math.max(...P.map(p => p.h)), w = Math.min(n > 1 ? 270 : 340, width - (n > 1 ? 110 : 40), ((height - 270) * W) / tall);
  const go = async () => {
    if (busy.current) return;
    busy.current = true; setErr('');
    try {
      const r = PixelRatio.get(), out: string[] = [], text = dayText(d, now);
      for (let i = 0; i < n; i++) { const u = await captureRef(refs.current[i]!, { format: 'png', quality: 1, width: 2160 / r, height: (5 * P[i].h) / r }); out.push(u.startsWith('file:') ? u : 'file://' + u); }
      if (n > 1 && MANY) await MANY.share(out, text, title);
      else if (NATIVE) await NATIVE.share(out[0], text, title);
      else await Sharing.shareAsync(out[0], { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
    } catch { setErr('تعذّرت المشاركة. أعد المحاولة.'); } finally { busy.current = false; }
  };
  const cards = P.map((p, i) => {
    const h = (w * p.h) / W, bh = (BIG * p.h) / W;
    return (
      <View key={i} style={{ borderRadius: 18, overflow: 'hidden', boxShadow: '0 10px 22px #0b34483d' }}>
        <View style={{ width: w, height: h }}><View style={{ position: 'absolute', left: (w - BIG) / 2, top: (h - bh) / 2, transform: [{ scale: w / BIG }] }}><View ref={v => { refs.current[i] = v; }} collapsable={false}><DayCard p={p} d={d} w={BIG} i={i} n={n} /></View></View></View>
      </View>
    );
  });
  return (
    <View style={{ alignItems: 'center' }}>
      <T s={18} w={700} style={{ marginBottom: n > 1 ? 2 : 14 }}>{title}</T>
      {n > 1 && <T s={13} c={C.soft} mid style={{ marginBottom: 12 }}>{`${cnt(d.M.length)} في ${n === 2 ? 'صورتين' : `${n} صور`}، تُرسل معاً`}</T>}
      {n > 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: 'stretch', marginHorizontal: -18 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 18, paddingBottom: 24, alignItems: 'center' }}>{cards}</ScrollView> : cards}
      <Btn label="مشاركة" icon="share" onPress={go} style={{ alignSelf: 'stretch', marginTop: n > 1 ? 0 : 16 }} />
      {!!err && <T s={13} mid style={{ marginTop: 8 }}>{err}</T>}
    </View>
  );
}
