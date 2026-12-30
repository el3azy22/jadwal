import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image as RNImage, Linking, Pressable, RefreshControl, ScrollView, ScrollViewInstance, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient as SLG, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useApp } from './app-context';
import { BAR, C } from './config';
import { added, best, Day, groups, Match, mine, onMine, over, sameCh, shown, st, word } from './model';
import { ap, Clock, cnt, DAYS, dO, hm, loc, longDay, per, shift, tzName } from './time';
import { Added, Btn, Chips, Fill, Icon, LeagueLogo, LeagueTag, Moved, Name, Score, START, Status, T, TeamCrest, tone, u } from './ui';
import { Watch } from './Watch';

type Props = { cur: string; today: string; /** عقب نص الليل ومباريات السهرة بعدها ما خلصت */ night: boolean; setCur: (d: string) => void; state: 'load' | 'ok' | 'none' | 'err'; off: boolean; refresh: () => Promise<void>; bottom: number };

export const moved = (m: Match, s: string, full?: boolean) => (m.mv != null && s === 'up' ? (full ? 'تغيّر الموعد، كان ' + hm(loc(m.t + (m.mv - m.mins) * 6e4)) : 'تغيّر الموعد') : '');

/** جرس المباراة */
export function Bell({ m, s = 32 }: { m: Match; s?: number }) {
  const { bell, belled } = useApp(), on = belled(m);
  return (
    <Pressable onPress={() => bell(m)} hitSlop={8} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="ذكّرني قبل المباراة"
      style={{ width: s, height: s, borderRadius: s, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.em : C.mist }}><Icon n="bell" s={s * 0.53} c={on ? '#fff' : C.soft} /></Pressable>
  );
}
/** سطر «القنوات الناقلة»: واحد للبطاقة لو كل مبارياتها على نفس القنوات، وإلا تحت كل مباراة */
export function ChFoot({ m, d }: { m: Match; d: Day }) {
  const many = m.channels.length > 2; // ثلاث قنوات وأكثر: العنوان فوق والقنوات في سطر تحته
  return <View style={[st_.pch, many && { flexDirection: 'column', alignItems: 'flex-start', gap: 7, paddingBottom: 10 }]}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon n="tv" s={15} c={C.soft} /><T s={12} w={600} c={C.soft} n={1}>القنوات الناقلة</T></View><Chips m={m} raw={d.raw} start={many} /></View>;
}
/** ضوء بلون كل فريق خلف شعاره: يميز مباريات فرقك */
function Tint({ m, d }: { m: Match; d: Day }) {
  const id = 't' + m.id.replace(/[^a-zA-Z0-9]/g, ''), L = [[d.raw.teams[m.home].color, 96, 'h'], [d.raw.teams[m.away].color, 4, 'a']] as const;
  return (
    <Fill viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>{L.map(([c, x, k]) => <RadialGradient key={k} id={id + k} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={1} gradientTransform={`translate(${x} 46) scale(58 78)`}><Stop offset="0" stopColor={tone(c)} stopOpacity={0.62} /><Stop offset="1" stopColor={tone(c)} stopOpacity={0} /></RadialGradient>)}</Defs>
      <Rect width={100} height={100} fill={`url(#${id}h)`} /><Rect width={100} height={100} fill={`url(#${id}a)`} />
    </Fill>
  );
}
/** سطر مباراة: الشعار والاسم، النتيجة، والجرس. الوقت ينكتب بس لو ما كان مكتوب فوقها (time) */
export function MatchRow({ m, d, foot, first, time, open }: { m: Match; d: Day; foot: boolean; first: boolean; time?: boolean; open?: () => void }) {
  const { S, nt, sheet, now } = useApp(), own = mine(S.teams, m, d.raw, nt).length > 0, s = st(m, d.raw.built, now), sh = shown(m, s), W = s === 'ft' ? m.pens ?? m.score : null;
  const side = (k: string, i: 0 | 1) => {
    const lost = !!W && W[i] < W[1 - i];
    return <View style={{ flex: 1, alignItems: 'center', gap: 4, minWidth: 0 }}><TeamCrest t={d.raw.teams[k]} s={38} /><Name w={lost ? 500 : 600} c={lost ? C.soft : C.ink}>{d.raw.teams[k].ar}</Name></View>;
  };
  const mv = moved(m, s);
  return (
    <Pressable onPress={open ?? (() => sheet({ k: 'match', id: m.id }))} accessibilityRole="button" style={({ pressed }) => [!first && { borderTopWidth: 1, borderColor: C.line }, pressed && { backgroundColor: C.press }]}>
      <View style={{ paddingHorizontal: 8, paddingTop: 10, paddingBottom: 9 }}>
      {own && <Tint m={m} d={d} />}
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {side(m.home, 0)}
        <View style={{ position: 'absolute', start: '32%', end: '32%', top: 0, minHeight: 38, alignItems: 'center', justifyContent: 'center' }}>
          {sh ? <Score v={m.score!} s={19} /> : time ? <T num s={19} lh={23}>{hm(m.c)}</T> : s === 'up' ? <T s={17} c={C.soft} lh={26}>×</T> : null}
          {s === 'up' ? (time ? <T s={12} w={500} c={C.soft} lh={18}>{per(m.c)}</T> : null) : m.pens && s === 'ft' ? null : <Status s={s} label={word(m, s)} />}
          {mv ? <Moved label={mv} /> : null}
        </View>
        {side(m.away, 1)}
      </View>
      {m.pens && s === 'ft' ? <Pens p={m.pens} /> : null}
      <Added label={added(m, s, now)} />
      {s === 'up' && <View style={{ position: 'absolute', end: 8, top: 10 }}><Bell m={m} s={30} /></View>}
      </View>
      {foot && <ChFoot m={m} d={d} />}
    </Pressable>
  );
}
export const Pens = ({ p, c = C.soft }: { p: [number, number]; c?: string }) => <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center' }}><T s={13} c={c}>ركلات الترجيح</T><Score v={p} s={15} c={c} /></View>;

export function LeagueCard({ d, x }: { d: Day; x: Match[] }) {
  const [all, setAll] = useState(false), same = sameCh(x), v = all || x.length < 8 ? x : x.slice(0, 6), more = x.length - v.length;
  return (
    <View style={st_.pl}>
      <LinearGradient colors={BAR} start={{ x: 1, y: 0 }} end={{ x: 0, y: 0 }} style={{ paddingVertical: 8, paddingHorizontal: 11 }}><LeagueTag raw={d.raw} id={x[0].league} c="#fff" /></LinearGradient>
      {v.map((m, i) => <MatchRow key={m.id} m={m} d={d} first={!i} foot={!same} />)}
      {same && <ChFoot m={x[0]} d={d} />}
      {more > 0 && <Pressable onPress={() => setAll(true)} accessibilityRole="button" style={{ minHeight: 50, borderTopWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}><T s={14} w={600} c={C.em}>{`عرض ${more} ${more > 10 ? 'مباراة أخرى' : 'مباريات أخرى'}`}</T></Pressable>}
    </View>
  );
}

/** الكرة في أيقونة التطبيق: القطع والخياطة، نفس رسمة الصفحة */
const PATCHES = 'M19.36,30.39L21.18,30.47L23.05,30.52L24.95,30.52L26.82,30.47L28.64,30.39L29.28,28.68L29.9,26.91L30.49,25.11L31.03,23.32L31.51,21.56L30.09,20.42L28.6,19.28L27.06,18.17L25.52,17.11L24,16.1L22.48,17.11L20.94,18.17L19.4,19.28L17.91,20.42L16.49,21.56L16.97,23.32L17.51,25.11L18.1,26.91L18.72,28.68ZM28.64,1.82L26.82,1.53L24.95,1.38L23.05,1.38L21.18,1.53L19.36,1.82L18.72,2.33L18.1,2.99L17.51,3.79L16.97,4.73L16.49,5.77L17.91,6.02L19.4,6.4L20.94,6.9L22.48,7.5L24,8.21L25.52,7.5L27.06,6.9L28.6,6.4L30.09,6.02L31.51,5.77L31.03,4.73L30.49,3.79L29.9,2.99L29.28,2.33ZM46.53,21.56L46.25,19.74L45.81,17.91L45.22,16.11L44.5,14.37L43.66,12.73L42.98,12.28L42.16,11.89L41.21,11.58L40.16,11.36L39.02,11.22L39.22,12.66L39.32,14.19L39.32,15.8L39.22,17.46L39.02,19.12L40.16,20.35L41.21,21.63L42.16,22.93L42.98,24.23L43.66,25.51L44.5,24.73L45.22,23.93L45.81,23.12L46.25,22.33ZM33.28,44.67L34.93,43.84L36.53,42.86L38.06,41.75L39.49,40.52L40.79,39.21L41.01,38.43L41.13,37.53L41.13,36.53L41.01,35.46L40.79,34.34L39.49,34.97L38.06,35.54L36.53,36.04L34.93,36.45L33.28,36.78L32.46,38.24L31.57,39.64L30.63,40.94L29.64,42.12L28.64,43.16L29.64,43.72L30.63,44.16L31.57,44.47L32.46,44.64ZM7.21,39.21L8.51,40.52L9.94,41.75L11.47,42.86L13.07,43.84L14.72,44.67L15.54,44.64L16.43,44.47L17.37,44.16L18.36,43.72L19.36,43.16L18.36,42.12L17.37,40.94L16.43,39.64L15.54,38.24L14.72,36.78L13.07,36.45L11.47,36.04L9.94,35.54L8.51,34.97L7.21,34.34L6.99,35.46L6.87,36.53L6.87,37.53L6.99,38.43ZM4.34,12.73L3.5,14.37L2.78,16.11L2.19,17.91L1.75,19.74L1.47,21.56L1.75,22.33L2.19,23.12L2.78,23.93L3.5,24.73L4.34,25.51L5.02,24.23L5.84,22.93L6.79,21.63L7.84,20.35L8.98,19.12L8.78,17.46L8.68,15.8L8.68,14.19L8.78,12.66L8.98,11.22L7.84,11.36L6.79,11.58L5.84,11.89L5.02,12.28Z';
const SEAMS = 'M24,16.96L24,14.4L24,11.91L24,9.6L24,7.57M30.7,21.82L33.13,21.03L35.5,20.26L37.7,19.55L39.63,18.92M28.14,29.7L29.64,31.77L31.11,33.78L32.46,35.65L33.66,37.3M19.86,29.7L18.36,31.77L16.89,33.78L15.54,35.65L14.34,37.3M17.3,21.82L14.87,21.03L12.5,20.26L10.3,19.55L8.37,18.92M30.7,5.39L33.13,6.63L35.5,8.17L37.7,9.95L39.63,11.88M17.3,5.39L14.87,6.63L12.5,8.17L10.3,9.95L8.37,11.88M43.77,24.62L43.34,27.32L42.61,30.05L41.59,32.68L40.36,35.12M29.52,42.99L26.82,43.42L24,43.56L21.18,43.42L18.48,42.99M7.64,35.12L6.41,32.68L5.39,30.05L4.66,27.32L4.23,24.62';
const Hand = ({ a, d }: { a: number; d: string }) => <G transform={`rotate(${a} 24 24)`}><Path d={d} fill="#fff" stroke="#fff" strokeWidth={2.4} /><Path d={d} fill="#E0402C" /></G>;
/** الساعة الصغيرة في شريط الساعات: كرة الأيقونة وعقاربها على الوقت المختار */
const Mini = ({ c }: { c: Clock }) => (
  <Svg width={40} height={40} viewBox="0 0 48 48">
    <Defs><RadialGradient id="dl" cx="0.38" cy="0.3" r="0.8"><Stop offset="0" stopColor="#fff" /><Stop offset="0.55" stopColor="#EAF5FA" /><Stop offset="1" stopColor="#A9D0E2" /></RadialGradient>
      <ClipPath id="pl"><Circle cx="24" cy="24" r="23" /></ClipPath></Defs>
    <Circle cx="24" cy="24" r="23" fill="url(#dl)" />
    <G clipPath="url(#pl)"><Path d={SEAMS} fill="none" stroke="#0B2431" strokeWidth={1} /><Path d={PATCHES} fill="#0B2431" /></G>
    <Hand a={c.h * 30 + c.m / 2} d="M22.2 15.8a1.8 1.8 0 0 1 3.6 0V24a1.8 1.8 0 0 1-3.6 0z" />
    <Hand a={c.m * 6} d="M22.5 9a1.5 1.5 0 0 1 3 0V24a1.5 1.5 0 0 1-3 0z" />
    <Circle cx="24" cy="24" r="2.8" fill="#E0402C" />
  </Svg>
);
/** بطاقة «فريقي»: كل المهم عن مباراة فريقك بلون الفريقين */
export function TeamCard({ m, d }: { m: Match; d: Day }) {
  const { sheet, now } = useApp(), s = st(m, d.raw.built, now), sh = shown(m, s), A = d.raw.teams[m.home], B = d.raw.teams[m.away], mv = moved(m, s, true);
  const col = (t: typeof A) => <View style={{ flex: 1, alignItems: 'center', gap: 7, minWidth: 0 }}><TeamCrest t={t} s={52} /><Name s={14} w={700}>{t.ar}</Name></View>;
  return (
    <Pressable onPress={() => sheet({ k: 'match', id: m.id })} accessibilityRole="button" style={({ pressed }) => [st_.top, pressed && { opacity: 0.85 }]}>
      <Tint m={m} d={d} />
      <LeagueTag raw={d.raw} id={m.league} mid />
      <View style={{ flexDirection: 'row', alignSelf: 'stretch' }}>
        {col(A)}
        <View style={{ position: 'absolute', start: 0, end: 0, top: 0, height: 52, alignItems: 'center', justifyContent: 'center' }}>
          {sh ? <Score v={m.score!} s={23} /> : <T num s={23} lh={27}>{hm(m.c)}</T>}<Status s={s} label={s === 'up' ? per(m.c) : word(m, s)} />
        </View>
        {col(B)}
      </View>
      {m.pens && s === 'ft' ? <Pens p={m.pens} /> : null}
      <Added label={added(m, s, now)} />
      {mv ? <Moved label={mv} /> : null}
      <Chips m={m} raw={d.raw} mid />
      {s === 'up' && <View style={{ position: 'absolute', end: 10, top: 10 }}><Bell m={m} s={34} /></View>}
    </Pressable>
  );
}

export function Home({ cur, today, night, setCur, state, off, refresh, bottom }: Props) {
  const { S, set, day: d, days, nt, now, sheet, page } = useApp();
  const { width, height } = useWindowDimensions(), { top } = useSafeAreaInsets();
  const w = Math.min(width * 0.8, 320), [sel, setSel] = useState<string | null>(null), [pull, setPull] = useState(false);
  const auto = useMemo(() => (d ? best(d, [], nt, now) : { m: undefined }), [d, nt, now]);
  useEffect(() => setSel(null), [cur]);
  // خلصت مباريات اليوم: الساعة تعرض أول مباراة ياية من جدول الغد، والمباريات المنتهية بالسحب على الساعة أو الضغط على وقتها
  const next = useMemo(() => {
    const n = d && cur === today && over(d, now) ? days.find(x => x.raw.date === shift(cur, 1)) : undefined, b = n && best(n, [], nt, now);
    return n && b?.m && st(b.m, n.raw.built, now) === 'up' ? { d: n, m: b.m } : null;
  }, [d, days, cur, today, nt, now]);
  const ring = d ? (next ? [...d.ord, next.m] : d.ord) : [], m = ring.find(x => x.id === sel) ?? next?.m ?? auto.m, md = next && m === next.m ? next.d : d;
  const list = useRef<ScrollViewInstance>(null), pos = useRef<Record<number, number>>({}), listY = useRef(0);
  const G_ = useMemo(() => (d ? groups(S.onlyMine && S.chans.length ? d.ord.filter(x => onMine(x, d.raw, S.chans)) : d.ord) : []), [d, S.onlyMine, S.chans]);
  const first = G_[0]?.t ?? 0, [at, setAt] = useState(first), [stuck, setStuck] = useState(false), nShown = G_.reduce((a, g) => a + g.n, 0);
  const mineToday = useMemo(() => (d ? d.ord.filter(x => mine(S.teams, x, d.raw, nt).length) : []), [d, S.teams, nt]);
  // «فريقي» يفتح أول يوم يكون فريقك يلعب، وبدون فرق مختارة ما في أزرار
  const [seg, setSeg] = useState<'all' | 'my' | null>(null), my = S.teams.length > 0 && (seg ?? (mineToday.length ? 'my' : 'all')) === 'my';
  useEffect(() => setSeg(null), [cur]);
  useEffect(() => { setAt(first); setStuck(false); pos.current = {}; }, [first, cur, my]);
  const RAIL = 50 + top;
  const spy = (y: number) => {
    let k = first;
    G_.forEach(g => { if ((pos.current[g.t] ?? 1e9) + listY.current - y < RAIL + 55) k = g.t; });
    if (k !== at) setAt(k);
    const on = !my && G_.length > 0 && y > listY.current - RAIL;
    if (on !== stuck) setStuck(on);
  };
  const go = (t: number) => list.current?.scrollTo({ y: (pos.current[t] ?? 0) + listY.current - RAIL + 4, animated: true });
  const step = (n: number) => { if (!d || !m) return; const i = ring.indexOf(m); setSel(ring[(i + n + ring.length) % ring.length].id); };
  const tabs = night ? ['أول أمس', 'الليلة', 'اليوم'] : ['أمس', 'اليوم', 'غداً'], tab = tabs[cur < today ? 0 : cur > today ? 2 : 1], dd = dO(cur), share = cur < today ? `شارك نتائج ${tab}` : `شارك جدول ${tab === 'غداً' ? 'الغد' : tab}`;
  // مباراة من يوم ثاني: يومها ينكتب جنب البطولة
  const nd = loc(now).d, tag = next && m === next.m && m.c.d !== nd ? `${m.c.d === shift(nd, 1) ? 'غداً ' : ''}${DAYS[dO(m.c.d).getUTCDay()]} · ` : '';
  const hero = (
    <View style={{ paddingTop: top + 12, paddingHorizontal: 16, paddingBottom: 54, minHeight: d ? undefined : height - bottom }}>
      <Fill>
        <Defs>
          <SLG id="hb" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#226E92" /><Stop offset="0.48" stopColor="#26769A" /><Stop offset="0.8" stopColor="#185672" /><Stop offset="1" stopColor="#104560" /></SLG>
          <RadialGradient id="hg" gradientUnits="userSpaceOnUse" cx={0} cy={0} r={1} gradientTransform={`translate(${width / 2} ${top + 390}) scale(${width * 0.9} 300)`}><Stop offset="0" stopColor="#B9E4F4" /><Stop offset="0.5" stopColor="#7DBFDB" /><Stop offset="1" stopColor="#7DBFDB" stopOpacity={0} /></RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#hb)" /><Rect width="100%" height="100%" fill="url(#hg)" />
      </Fill>
      <View style={st_.hw}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <View style={{ flexShrink: 1 }}>
            <T s={Math.max(22, Math.min(25, width * 0.06))} w={700} c="#fff" lh={34}>جدول المباريات</T>
            <T s={13} c={C.sky} lh={21}>{`${night && cur === today ? 'سهرة ' : ''}${longDay(cur)} ${dd.getUTCFullYear()}${d?.M.length ? ' · ' + cnt(d.M.length) : ''}`}</T>
            <Pressable onPress={() => sheet({ k: 'device' })} hitSlop={6} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28 }}><Icon n="clock" s={15} c={C.sky} /><T s={12.5} c={C.sky}>المواعيد <T s={12.5} c={C.sky} style={{ textDecorationLine: 'underline', textDecorationColor: '#ffffff70' }}>{tzName()}</T></T></Pressable>
          </View>
          <Pressable onPress={() => sheet({ k: 'device' })} accessibilityRole="button" accessibilityLabel="جهاز المشاهدة والتوقيت" style={st_.dev}><Icon n="tv" s={19} c="#fff" /></Pressable>
        </View>
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', marginTop: 6, borderBottomWidth: 1, borderColor: '#ffffff40' }}>
          {[-1, 0, 1].map(n => {
            const x = shift(today, n), on = x === cur, o = dO(x);
            return (
              <Pressable key={n} onPress={() => setCur(x)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 }}>
                <T num s={on ? 23 : 19} c={on ? '#fff' : '#E1F1F8'}>{o.getUTCDate()}</T>
                <View><T s={12} w={on ? 700 : 600} c={on ? '#fff' : '#E1F1F8'} lh={16}>{tabs[n + 1]}</T><T s={12} c={on ? '#fff' : '#E1F1F8'} lh={16}>{DAYS[o.getUTCDay()]}</T></View>
                {on && <View style={{ position: 'absolute', bottom: -1, start: '12%', end: '12%', height: 3, borderRadius: 3, backgroundColor: '#fff' }} />}
              </Pressable>
            );
          })}
        </View>
        {d && m && md ? (
          <>
            <Watch d={d} md={md} m={m} w={w} now={now} step={step} onHub={() => sheet({ k: 'match', id: m.id })}
              onHour={h => { const g = d.H[h]; if (!g.includes(m)) setSel(g[0].id); if (g.length > 1) sheet({ k: 'hour', h }); else if (g.includes(m)) sheet({ k: 'match', id: m.id }); }} />
            <Pressable onPress={() => sheet({ k: 'match', id: m.id })} accessibilityRole="button" accessibilityLabel={`تفاصيل المباراة: ${md.raw.teams[m.home].ar} × ${md.raw.teams[m.away].ar}`} style={({ pressed }) => [st_.cap, pressed && { opacity: 0.8 }]}>
              <LinearGradient colors={['#175673b0', '#0e4560c0']} style={[StyleSheet.absoluteFill, { borderRadius: 22 }]} />
              <LeagueLogo raw={md.raw} id={m.league} s={1.55} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T s={13} w={500} c={C.sky} mid fit lh={19}>{tag + md.raw.leagues[m.league].ar}</T>
                <Name s={18} w={700} c="#fff">{`${md.raw.teams[m.home].ar}  ×  ${md.raw.teams[m.away].ar}`}</Name>
              </View>
              <View style={st_.go}><Icon n="left" s={18} c="#fff" w={2.5} /></View>
            </Pressable>
          </>
        ) : (
          <View style={{ paddingTop: 70, gap: 18, alignItems: 'center' }}>
            <T s={16} c="#fff" mid>{state === 'load' ? 'جارٍ تحميل الجدول…' : state === 'none' ? 'لا توجد مباريات في البطولات المختارة لهذا اليوم.' : cur > today ? 'يُنشر جدول الغد صباح كل يوم.' : 'تعذّر تحميل الجدول. تأكد من الإنترنت وأعد المحاولة.'}</T>
            {state === 'err' && <Btn label="أعد المحاولة" ghost onPress={refresh} style={{ minWidth: 180 }} />}
          </View>
        )}
      </View>
    </View>
  );
  if (!d || !m) return <ScrollView style={{ backgroundColor: '#104560' }} refreshControl={<RefreshControl refreshing={pull} tintColor="#fff" onRefresh={async () => { setPull(true); await refresh(); setPull(false); }} />}>{hero}</ScrollView>;
  const up = loc(Date.parse(d.raw.built));
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView ref={list} scrollEventThrottle={32} onScroll={e => spy(e.nativeEvent.contentOffset.y)} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottom }}
        refreshControl={<RefreshControl refreshing={pull} tintColor="#fff" onRefresh={async () => { setPull(true); await refresh(); setPull(false); }} />}>
        {hero}
        <View style={{ marginTop: -28, paddingTop: 22, paddingHorizontal: 16, backgroundColor: C.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26 }}>
          <View style={u.wide}>
            {S.teams.length > 0 && <View accessibilityRole="tablist" style={st_.seg}>{([['all', 'كل المباريات'], ['my', 'فريقي']] as const).map(([k, l]) => {
              const on = my === (k === 'my');
              return <Pressable key={k} onPress={() => setSeg(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[st_.segb, on && { backgroundColor: C.em }]}><T s={15} w={on ? 700 : 600} c={on ? '#fff' : C.soft}>{l}</T></Pressable>;
            })}</View>}
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
              <Pressable onPress={() => sheet({ k: 'day', title: share })} accessibilityRole="button" style={({ pressed }) => [st_.pill, u.ghost, { flex: 1 }, pressed && { backgroundColor: C.press }]}><Icon n="share" s={17} c={C.em} /><T s={13.5} w={600} c={C.em} n={1}>{share}</T></Pressable>
              {!my && (on => <Pressable onPress={() => (S.chans.length ? set({ onlyMine: !on }) : page('chans'))} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="عرض مباريات قنواتي فقط" style={[st_.pill, { flex: 1 }, on && { backgroundColor: C.em }]}><Icon n={on ? 'check' : 'tv'} s={16} c={on ? '#fff' : C.soft} /><T s={13.5} w={600} c={on ? '#fff' : C.soft}>قنواتي فقط</T></Pressable>)(S.onlyMine && S.chans.length > 0)}
            </View>
            {my ? (
              <View style={{ gap: 12, paddingBottom: 26 }}>
                {mineToday.map(x => <TeamCard key={x.id} m={x} d={d} />)}
                {!mineToday.length && <View style={{ paddingVertical: 34, alignItems: 'center', gap: 4 }}><T s={15} mid c={C.soft}>{`لا توجد مباراة لفرقك ${tab}.`}</T><Pressable onPress={() => page('teams')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}><T s={14} w={600} c={C.em}>تعديل فرقي</T></Pressable></View>}
              </View>
            ) : (
              <T s={12.5} c={C.soft} mid n={1} style={{ marginBottom: 10 }}>{S.onlyMine && S.chans.length ? `${nShown} من ${cnt(d.M.length)}` : off ? 'بدون إنترنت، آخر نسخة محفوظة' : cur <= today ? `آخر تحديث ${hm(up)} ${ap(up)}` : ''}</T>
            )}
          </View>
        </View>
        {!my && <>
        <Rail d={d} g={G_} at={at} now={now} go={go} />
        <View style={{ paddingHorizontal: 16 }} onLayout={e => { listY.current = e.nativeEvent.layout.y; }}>
          <View style={[u.wide, { paddingStart: 20 }]}>
            <View style={{ position: 'absolute', start: 0, top: 34, bottom: 30, width: 9 }}><Svg width={9} height="100%"><Line x1={4.5} y1={0} x2={4.5} y2={20000} stroke="#6F97A9" strokeWidth={9} strokeDasharray="1 8" /></Svg></View>
            {!G_.length && <View style={{ paddingVertical: 40 }}><T s={15} mid c={C.soft}>{`لا توجد مباريات على قنواتك ${tab}.`}</T></View>}
            {G_.map(g => (
              <View key={g.t} style={{ paddingTop: 18 }} onLayout={e => { pos.current[g.t] = e.nativeEvent.layout.y; }}>
                <View style={{ position: 'absolute', start: -20, top: 29, width: 15, height: 4, borderRadius: 2, backgroundColor: C.em, boxShadow: `0 0 0 4px ${C.paper}` }} />
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 }}><T num s={25} lh={30}>{hm(g.c)}</T><T s={12.5} c={C.soft}>{per(g.c)}</T><View style={{ flex: 1 }} /><T s={12} c={C.soft}>{cnt(g.n)}</T></View>
                {g.L.map(l => <LeagueCard key={l.id} d={d} x={l.x} />)}
              </View>
            ))}
          </View>
        </View>
        </>}
        <Founder />
      </ScrollView>
      {stuck && <View style={{ position: 'absolute', top: 0, start: 0, end: 0, paddingTop: top, backgroundColor: BAR[0], boxShadow: '0 8px 18px #0b34483d' }}><Rail d={d} g={G_} at={at} now={now} go={go} /></View>}
    </View>
  );
}
const RTLWEB = typeof document !== 'undefined';
/** شريط الساعات: يتبع مكانك في الجدول، ومعه ساعة صغيرة على نفس الوقت */
function Rail({ d, g, at, now, go }: { d: Day; g: ReturnType<typeof groups>; at: number; now: number; go: (t: number) => void }) {
  const ref = useRef<ScrollViewInstance>(null), X = useRef<Record<number, [number, number]>>({}), W = useRef([0, 0]);
  const follow = useCallback((animated: boolean) => {
    const x = X.current[at], [vw, cw] = W.current;
    if (x && vw && cw > vw) ref.current?.scrollTo({ x: Math.max(0, Math.min(cw - vw, x[0] - vw / 2 + x[1] / 2)) - (RTLWEB ? cw - vw : 0), animated });
  }, [at]);
  useEffect(() => { follow(true); }, [follow]);
  return (
    <LinearGradient colors={BAR} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, paddingStart: 16 }}>
      <Mini c={loc(at || now)} />
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} onLayout={e => { W.current[0] = e.nativeEvent.layout.width; follow(false); }} onContentSizeChange={x => { W.current[1] = x; follow(false); }} contentContainerStyle={{ paddingEnd: 16 }}>
        {g.map(x => {
          const on = x.t === at, c = on ? '#fff' : '#BBD8E5';
          return (
            <Pressable key={x.t} onLayout={e => { X.current[x.t] = [e.nativeEvent.layout.x, e.nativeEvent.layout.width]; }} onPress={() => go(x.t)} accessibilityRole="button" accessibilityState={{ selected: on }}
              style={{ minWidth: 62, minHeight: 42, paddingHorizontal: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              {x.live.some(m => st(m, d.raw.built, now) === 'live') && <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.red }} />}
              <T num s={on ? 18 : 15} c={c}>{hm(x.c)}</T><T s={11} c={c} style={{ opacity: 0.8 }}>{ap(x.c)}</T>
              {on && <View style={{ position: 'absolute', bottom: 0, start: 0, end: 0, alignItems: 'center' }}><View style={{ height: 3, width: 30, borderRadius: 3, backgroundColor: '#fff' }} /></View>}
            </Pressable>
          );
        })}
      </ScrollView>
    </LinearGradient>
  );
}

const SOC: [string, string, string][] = [
  ['https://x.com/el3azy22', 'حساب العازي في X', 'M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z'],
  ['https://instagram.com/el3azy22', 'حساب العازي في إنستغرام', 'M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077'],
  ['https://www.snapchat.com/add/el3azy22', 'حساب العازي في سناب شات', 'M12.206.793c.99 0 4.347.276 5.93 3.821.529 1.193.403 3.219.299 4.847l-.003.06c-.012.18-.022.345-.03.51.075.045.203.09.401.09.3-.016.659-.12 1.033-.301.165-.088.344-.104.464-.104.182 0 .359.029.509.09.45.149.734.479.734.838.015.449-.39.839-1.213 1.168-.089.029-.209.075-.344.119-.45.135-1.139.36-1.333.81-.09.224-.061.524.12.868l.015.015c.06.136 1.526 3.475 4.791 4.014.255.044.435.27.42.509 0 .075-.015.149-.045.225-.24.569-1.273.988-3.146 1.271-.059.091-.12.375-.164.57-.029.179-.074.36-.134.553-.076.271-.27.405-.555.405h-.03c-.135 0-.313-.031-.538-.074-.36-.075-.765-.135-1.273-.135-.3 0-.599.015-.913.074-.6.104-1.123.464-1.723.884-.853.599-1.826 1.288-3.294 1.288-.06 0-.119-.015-.18-.015h-.149c-1.468 0-2.427-.675-3.279-1.288-.599-.42-1.107-.779-1.707-.884-.314-.045-.629-.074-.928-.074-.54 0-.958.089-1.272.149-.211.043-.391.074-.54.074-.374 0-.523-.224-.583-.42-.061-.192-.09-.389-.135-.567-.046-.181-.105-.494-.166-.57-1.918-.222-2.95-.642-3.189-1.226-.031-.063-.052-.15-.055-.225-.015-.243.165-.465.42-.509 3.264-.54 4.73-3.879 4.791-4.02l.016-.029c.18-.345.224-.645.119-.869-.195-.434-.884-.658-1.332-.809-.121-.029-.24-.074-.346-.119-1.107-.435-1.257-.93-1.197-1.273.09-.479.674-.793 1.168-.793.146 0 .27.029.383.074.42.194.789.3 1.104.3.234 0 .384-.06.465-.105l-.046-.569c-.098-1.626-.225-3.651.307-4.837C7.392 1.077 10.739.807 11.727.807l.419-.015h.06z'],
];
export function Founder() {
  return (
    <LinearGradient colors={BAR} style={{ marginTop: 26, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 18 }}>
      <View style={[u.wide, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <LinearGradient colors={['#fff', '#8FB4C4', '#F4F7F9', '#7FA5B6']} locations={[0, 0.45, 0.7, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 56, height: 56, borderRadius: 28, padding: 3 }}><RNImage source={require('../assets/me.webp')} style={{ width: 50, height: 50, borderRadius: 25 }} /></LinearGradient>
          <View><T s={12} c="#B9D4E0" lh={17}>مؤسس التطبيق</T><T s={15} w={700} c="#fff" lh={21}>العازي</T></View>
        </View>
        <View style={{ flexDirection: 'row' }}>{SOC.map(([h, l, p]) => <Pressable key={h} onPress={() => Linking.openURL(h)} accessibilityRole="link" accessibilityLabel={l} style={{ width: 42, height: 44, alignItems: 'center', justifyContent: 'center' }}><Svg width={18} height={18} viewBox="0 0 24 24" fill="#E3F1F8"><Path d={p} /></Svg></Pressable>)}</View>
      </View>
      <T s={11.5} c="#B9D4E0" mid style={[START, { textAlign: 'center', marginTop: 12 }]}>التطبيق غير تابع لأي نادٍ أو دوري أو قناة.</T>
    </LinearGradient>
  );
}

const st_ = StyleSheet.create({
  hw: { width: '100%', maxWidth: 460, alignSelf: 'center' },
  dev: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff24', borderWidth: 1, borderColor: '#ffffff40' },
  seg: { flexDirection: 'row', padding: 4, borderRadius: 99, backgroundColor: C.pale, marginBottom: 14 },
  segb: { flex: 1, minHeight: 44, borderRadius: 99, alignItems: 'center', justifyContent: 'center' },
  cap: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 22, minHeight: 72, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: '#ffffff40', boxShadow: '0 18px 34px #06293a4d' },
  go: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff26' },
  top: { borderRadius: 22, paddingHorizontal: 10, paddingTop: 12, paddingBottom: 13, gap: 10, alignItems: 'center', overflow: 'hidden', backgroundColor: '#fff', boxShadow: '0 14px 28px #0b34481f' },
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 40, paddingHorizontal: 16, borderRadius: 99, backgroundColor: C.mist },
  pl: { borderRadius: 18, backgroundColor: '#fff', marginBottom: 10, overflow: 'hidden', boxShadow: '0 8px 20px #0b344824' },
  pch: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingVertical: 8, paddingHorizontal: 10, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.pale },
});
