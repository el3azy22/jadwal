import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image as RNImage, Linking, Pressable, RefreshControl, ScrollView, ScrollViewInstance, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Line, LinearGradient as SLG, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useApp } from './app-context';
import { C } from './config';
import { best, Day, groups, Match, mine, onMine, over, sameCh, shown, st, word } from './model';
import { ap, Clock, cnt, DAYS, dO, hm, loc, longDay, per, shift, tzName } from './time';
import { Btn, Chips, Fill, Icon, LeagueTag, Moved, Name, Score, START, Status, T, TeamCrest, u } from './ui';
import { Watch } from './Watch';

type Props = { cur: string; today: string; /** عقب نص الليل ومباريات السهرة بعدها ما خلصت */ night: boolean; setCur: (d: string) => void; state: 'load' | 'ok' | 'none' | 'err'; off: boolean; refresh: () => Promise<void>; bottom: number };

export const moved = (m: Match, s: string, full?: boolean) => (m.mv != null && s === 'up' ? (full ? 'تغيّر الموعد، كان ' + hm(loc(m.t + (m.mv - m.mins) * 6e4)) : 'تغيّر الموعد') : '');

/** جرس المباراة */
export function Bell({ m, s = 32 }: { m: Match; s?: number }) {
  const { bell, belled } = useApp(), on = belled(m);
  return (
    <Pressable onPress={() => bell(m)} hitSlop={8} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel="ذكّرني قبل المباراة"
      style={{ width: s, height: s, borderRadius: s, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.em : '#EAF3F8' }}><Icon n="bell" s={s * 0.53} c={on ? '#fff' : '#5E7F8F'} /></Pressable>
  );
}
/** سطر «القنوات الناقلة»: واحد للبطاقة لو كل مبارياتها على نفس القنوات، وإلا تحت كل مباراة */
export const ChFoot = ({ m, d }: { m: Match; d: Day }) => (
  <View style={st_.pch}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon n="tv" s={15} c={C.soft} /><T s={12} w={600} c={C.soft} n={1}>القنوات الناقلة</T></View><Chips m={m} raw={d.raw} /></View>
);
/** سطر مباراة: الشعار والاسم، الوقت أو النتيجة، والجرس */
export function MatchRow({ m, d, foot, first, open }: { m: Match; d: Day; foot: boolean; first: boolean; open?: () => void }) {
  const { sheet, now } = useApp(), s = st(m, d.raw.built, now), sh = shown(m, s), W = s === 'ft' ? m.pens ?? m.score : null;
  const side = (k: string, i: 0 | 1) => {
    const lost = !!W && W[i] < W[1 - i];
    return <View style={{ flex: 1, alignItems: 'center', gap: 4, minWidth: 0 }}><TeamCrest t={d.raw.teams[k]} s={38} /><Name w={lost ? 500 : 600} c={lost ? C.soft : C.ink}>{d.raw.teams[k].ar}</Name></View>;
  };
  const mv = moved(m, s);
  return (
    <Pressable onPress={open ?? (() => sheet({ k: 'match', id: m.id }))} accessibilityRole="button" style={({ pressed }) => [!first && { borderTopWidth: 1, borderColor: C.line }, pressed && { backgroundColor: '#e4f1f7' }]}>
      <View style={{ paddingHorizontal: 8, paddingTop: 10, paddingBottom: 9 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {side(m.home, 0)}
        <View style={{ position: 'absolute', start: '32%', end: '32%', top: 0, minHeight: 38, alignItems: 'center', justifyContent: 'center' }}>
          {sh ? <Score v={m.score!} s={19} /> : <T num s={19} lh={23}>{hm(m.c)}</T>}
          {s === 'up' ? <T s={12} w={500} c={C.soft} lh={18}>{per(m.c)}</T> : m.pens && s === 'ft' ? null : <Status s={s} label={word(m, s)} />}
          {mv ? <Moved label={mv} /> : null}
        </View>
        {side(m.away, 1)}
      </View>
      {m.pens && s === 'ft' ? <Pens p={m.pens} /> : null}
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
      <LinearGradient colors={['#1B6887', '#10465F']} start={{ x: 1, y: 0 }} end={{ x: 0, y: 0 }} style={{ paddingVertical: 8, paddingHorizontal: 11 }}><LeagueTag raw={d.raw} id={x[0].league} c="#fff" /></LinearGradient>
      {v.map((m, i) => <MatchRow key={m.id} m={m} d={d} first={!i} foot={!same} />)}
      {same && <ChFoot m={x[0]} d={d} />}
      {more > 0 && <Pressable onPress={() => setAll(true)} accessibilityRole="button" style={{ minHeight: 50, borderTopWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}><T s={14} w={600} c={C.em}>{`عرض ${more} ${more > 10 ? 'مباراة أخرى' : 'مباريات أخرى'}`}</T></Pressable>}
    </View>
  );
}

const Mini = ({ c }: { c: Clock }) => (
  <Svg width={40} height={40} viewBox="0 0 48 48">
    <Defs><SLG id="pl" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#fff" /><Stop offset="0.45" stopColor="#A9B6BD" /><Stop offset="0.7" stopColor="#F4F7F9" /><Stop offset="1" stopColor="#8D9BA3" /></SLG>
      <RadialGradient id="dl" cx="0.35" cy="0.3" r="0.9"><Stop offset="0" stopColor="#D3F0FB" /><Stop offset="1" stopColor="#5CA5C4" /></RadialGradient></Defs>
    <Circle cx="24" cy="24" r="23" fill="url(#pl)" /><Circle cx="24" cy="24" r="19" fill="url(#dl)" />
    <Path d="M24 8v3M24 37v3M8 24h3M37 24h3" stroke="#0D4A66" strokeWidth={1.6} strokeLinecap="round" />
    <G transform={`rotate(${c.h * 30 + c.m / 2} 24 24)`}><Path d="M24 25V16" stroke="#08293A" strokeWidth={3} strokeLinecap="round" /></G>
    <G transform={`rotate(${c.m * 6} 24 24)`}><Path d="M24 25V11" stroke="#08293A" strokeWidth={1.8} strokeLinecap="round" /></G>
    <Circle cx="24" cy="24" r="2" fill="#E0402C" />
  </Svg>
);
const hue = (c?: string) => (/^#[0-9a-f]{6}$/i.test(c ?? '') ? c! : '#0B6A57');
/** بطاقة «أبرز المباريات»: لون كل فريق ضوء خلف شعاره */
function TopCard({ m, d, w }: { m: Match; d: Day; w: number }) {
  const { sheet, now } = useApp(), s = st(m, d.raw.built, now), sh = shown(m, s), A = d.raw.teams[m.home], B = d.raw.teams[m.away], id = m.id.replace(/[^a-zA-Z0-9]/g, '');
  const col = (t: typeof A) => <View style={{ flex: 1, alignItems: 'center', gap: 7, minWidth: 0 }}><TeamCrest t={t} s={52} /><Name s={14} w={700}>{t.ar}</Name></View>;
  return (
    <Pressable onPress={() => sheet({ k: 'match', id: m.id })} accessibilityRole="button" style={[st_.top, { width: w }]}>
      <Fill viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>{[[A, 96, 'h'], [B, 4, 'a']].map(([t, x, k]) => <RadialGradient key={k as string} id={id + k} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={1} gradientTransform={`translate(${x} 46) scale(58 78)`}><Stop offset="0" stopColor={hue((t as typeof A).color)} stopOpacity={0.62} /><Stop offset="1" stopColor={hue((t as typeof A).color)} stopOpacity={0} /></RadialGradient>)}</Defs>
        <Rect width={100} height={100} fill={`url(#${id}h)`} /><Rect width={100} height={100} fill={`url(#${id}a)`} />
      </Fill>
      <LeagueTag raw={d.raw} id={m.league} mid />
      <View style={{ flexDirection: 'row', alignSelf: 'stretch' }}>
        {col(A)}
        <View style={{ position: 'absolute', start: 0, end: 0, top: 0, height: 52, alignItems: 'center', justifyContent: 'center' }}>
          {sh ? <Score v={m.score!} s={23} /> : <T num s={23} lh={27}>{hm(m.c)}</T>}<Status s={s} label={s === 'up' ? per(m.c) : word(m, s)} />
        </View>
        {col(B)}
      </View>
      <Chips m={m} raw={d.raw} mid />
    </Pressable>
  );
}

export function Home({ cur, today, night, setCur, state, off, refresh, bottom }: Props) {
  const { S, set, day: d, days, nt, now, sheet, page } = useApp();
  const { width, height } = useWindowDimensions(), { top } = useSafeAreaInsets();
  const w = Math.min(width * 0.8, 320), [sel, setSel] = useState<string | null>(null), [pull, setPull] = useState(false);
  const auto = useMemo(() => (d ? best(d, S.teams, nt, now) : { my: false, m: undefined }), [d, S.teams, nt, now]);
  useEffect(() => setSel(null), [cur]);
  // خلصت مباريات اليوم: الساعة تعرض أول مباراة ياية من جدول الغد، والمباريات المنتهية باقية بالأسهم
  const next = useMemo(() => {
    const n = d && cur === today && over(d, now) ? days.find(x => x.raw.date === shift(cur, 1)) : undefined, b = n && best(n, S.teams, nt, now);
    return n && b?.m && st(b.m, n.raw.built, now) === 'up' ? { d: n, m: b.m, my: b.my } : null;
  }, [d, days, cur, today, S.teams, nt, now]);
  const ring = d ? (next ? [...d.ord, next.m] : d.ord) : [], m = ring.find(x => x.id === sel) ?? next?.m ?? auto.m, md = next && m === next.m ? next.d : d;
  const list = useRef<ScrollViewInstance>(null), pos = useRef<Record<number, number>>({}), listY = useRef(0);
  const G_ = useMemo(() => (d ? groups(S.onlyMine && S.chans.length ? d.ord.filter(x => onMine(x, d.raw, S.chans)) : d.ord) : []), [d, S.onlyMine, S.chans]);
  const first = G_[0]?.t ?? 0, [at, setAt] = useState(first), [stuck, setStuck] = useState(false), nShown = G_.reduce((a, g) => a + g.n, 0);
  useEffect(() => { setAt(first); pos.current = {}; }, [first, cur]);
  const RAIL = 50 + top;
  const spy = (y: number) => {
    let k = first;
    G_.forEach(g => { if ((pos.current[g.t] ?? 1e9) + listY.current - y < RAIL + 55) k = g.t; });
    if (k !== at) setAt(k);
    const on = G_.length > 0 && y > listY.current - RAIL;
    if (on !== stuck) setStuck(on);
  };
  const go = (t: number) => list.current?.scrollTo({ y: (pos.current[t] ?? 0) + listY.current - RAIL + 4, animated: true });
  const step = (n: number) => { if (!d || !m) return; const i = ring.indexOf(m); setSel(ring[(i + n + ring.length) % ring.length].id); };
  const s = md && m ? st(m, md.raw.built, now) : 'up';
  const mineToday = useMemo(() => (d ? d.ord.filter(x => mine(S.teams, x, d.raw, nt).length) : []), [d, S.teams, nt]);
  const tops = useMemo(() => (d ? [...d.M].sort((a, b) => b.power - a.power || a.t - b.t).slice(0, 3) : []), [d]);
  const tabs = night ? ['أول أمس', 'الليلة', 'اليوم'] : ['أمس', 'اليوم', 'غداً'], tab = tabs[cur < today ? 0 : cur > today ? 2 : 1], dayName = tab === 'غداً' ? 'الغد' : tab, dd = dO(cur), cardW = Math.min(width * 0.74, 290);
  const nd = loc(now).d, tag = next && m === next.m ? `${next.my ? 'مباراة فريقك القادمة' : 'المباراة القادمة'} · ${m.c.d === nd ? 'اليوم ' : m.c.d === shift(nd, 1) ? 'غداً ' : ''}${DAYS[dO(m.c.d).getUTCDay()]}` : auto.my && auto.m === m && cur === today ? `مباراة فريقك ${tab}` : '';
  const strip = (x: Match[]) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 22 }} snapToInterval={cardW + 10} decelerationRate="fast">{x.map(z => <TopCard key={z.id} m={z} d={d!} w={x.length === 1 ? Math.min(width - 32, 640) : cardW} />)}</ScrollView>
  );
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
            <View style={st_.cap}>
              <LinearGradient colors={['#175673b0', '#0e4560c0']} style={[StyleSheet.absoluteFill, { borderRadius: 22 }]} />
              <Pressable onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel="المباراة السابقة" style={st_.nav}><Icon n="right" s={19} c="#fff" w={2.5} /></Pressable>
              <Pressable onPress={() => sheet({ k: 'match', id: m.id })} accessibilityRole="button" accessibilityLabel={`تفاصيل المباراة: ${md.raw.teams[m.home].ar} × ${md.raw.teams[m.away].ar}`} style={({ pressed }) => ({ flex: 1, minWidth: 0, alignItems: 'center', opacity: pressed ? 0.75 : 1 })}>
                {!!tag && <View style={{ backgroundColor: '#fff', borderRadius: 99, paddingHorizontal: 11, marginBottom: 7 }}><T s={12} w={700} c={C.em} lh={21}>{tag}</T></View>}
                <LeagueTag raw={md.raw} id={m.league} c="#fff" mid />
                <T s={18} w={700} c="#fff" mid fit style={{ marginTop: 4, marginBottom: 7, alignSelf: 'stretch' }}>{md.raw.teams[m.home].ar}<T s={18} w={500} c={C.ice}>{'  ×  '}</T>{md.raw.teams[m.away].ar}</T>
                {m.pens && s === 'ft' ? <View style={{ marginBottom: 8 }}><Pens p={m.pens} c="#fff" /></View> : null}
                {moved(m, s, true) ? <View style={{ marginBottom: 8 }}><Moved label={moved(m, s, true)} /></View> : null}
                <Chips m={m} raw={md.raw} mid dim="#ffffffc0" />
                <View style={st_.more}><Icon n="pin" s={17} w={2} /><T s={13.5} w={700} c={C.em} lh={20}>تفاصيل المباراة</T><Icon n="left" s={14} w={2.8} /></View>
              </Pressable>
              <Pressable onPress={() => step(1)} accessibilityRole="button" accessibilityLabel="المباراة التالية" style={st_.nav}><Icon n="left" s={19} c="#fff" w={2.5} /></Pressable>
            </View>
            {d.H.some(g => g.length > 1) && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 11 }}><View style={{ backgroundColor: '#fff', borderRadius: 99, paddingHorizontal: 6 }}><T num s={13} c={C.arc} lh={19} style={{ writingDirection: 'ltr' }}>+2</T></View><T s={12.5} c={C.sky} style={{ flexShrink: 1 }}>مباريات أخرى في الساعة نفسها، اضغط لعرضها</T></View>}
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
            {mineToday.length > 0 && <><T s={18} w={700}>{`مباريات فرقك ${dayName}`}</T>{strip(mineToday)}</>}
            <T s={18} w={700}>{`أبرز مباريات ${dayName}`}</T><T s={12.5} c={C.soft}>اضغط على أي مباراة لمعرفة الملعب والمعلق.</T>{strip(tops)}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}><T s={18} w={700}>الجدول الكامل</T><T s={13} c={C.soft} n={1} style={{ flexShrink: 1 }}>{S.onlyMine && S.chans.length ? `${nShown} من ${cnt(d.M.length)}` : off ? 'بدون إنترنت، آخر نسخة محفوظة' : cur <= today ? `آخر تحديث ${hm(up)} ${ap(up)}` : ''}</T></View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, marginBottom: 12 }}>
              {([[false, 'كل القنوات'], [true, 'قنواتي']] as const).map(([v, l]) => {
                const on = (S.onlyMine && S.chans.length > 0) === v;
                return <Pressable key={l} onPress={() => (v && !S.chans.length ? page('chans') : set({ onlyMine: v }))} accessibilityRole="button" accessibilityState={{ selected: on }} style={[st_.pill, on && { backgroundColor: C.em }]}>{v && <Icon n="tv" s={16} c={on ? '#fff' : C.soft} />}<T s={13.5} w={600} c={on ? '#fff' : C.soft}>{l}</T></Pressable>;
              })}
              {S.chans.length > 0 && <Pressable onPress={() => page('chans')} hitSlop={6} accessibilityRole="button" style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 6 }}><T s={13} w={600} c={C.em}>تعديل</T></Pressable>}
            </View>
          </View>
        </View>
        <Rail d={d} g={G_} at={at} now={now} go={go} />
        <View style={{ paddingHorizontal: 16 }} onLayout={e => { listY.current = e.nativeEvent.layout.y; }}>
          <View style={[u.wide, { paddingStart: 20 }]}>
            <View style={{ position: 'absolute', start: 0, top: 34, bottom: 30, width: 9 }}><Svg width={9} height="100%"><Line x1={4.5} y1={0} x2={4.5} y2={20000} stroke="#6F97A9" strokeWidth={9} strokeDasharray="1 8" /></Svg></View>
            {!G_.length && <View style={{ paddingVertical: 40 }}><T s={15} mid c={C.soft}>{`لا توجد مباريات على قنواتك ${tab}.`}</T></View>}
            {G_.map(g => (
              <View key={g.t} style={{ paddingTop: 18 }} onLayout={e => { pos.current[g.t] = e.nativeEvent.layout.y; }}>
                <View style={{ position: 'absolute', start: -20, top: 29, width: 15, height: 4, borderRadius: 2, backgroundColor: '#0F4660', boxShadow: `0 0 0 4px ${C.paper}` }} />
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 8 }}><T num s={25} lh={30}>{hm(g.c)}</T><T s={12.5} c={C.soft}>{per(g.c)}</T><View style={{ flex: 1 }} /><T s={12} c={C.soft}>{cnt(g.n)}</T></View>
                {g.L.map(l => <LeagueCard key={l.id} d={d} x={l.x} />)}
              </View>
            ))}
          </View>
        </View>
        <Founder />
      </ScrollView>
      {stuck && <View style={{ position: 'absolute', top: 0, start: 0, end: 0, paddingTop: top, backgroundColor: '#165673', boxShadow: '0 8px 18px #0b34483d' }}><Rail d={d} g={G_} at={at} now={now} go={go} /></View>}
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
    <LinearGradient colors={['#165673', '#0F4159']} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, paddingStart: 16 }}>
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
    <LinearGradient colors={['#134B65', '#0A2E42']} style={{ marginTop: 26, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 18 }}>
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
  more: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 38, marginTop: 11, paddingHorizontal: 16, borderRadius: 99, backgroundColor: C.ice, boxShadow: '0 3px 8px #06232f55' },
  cap: { flexDirection: 'row', alignItems: 'center', borderRadius: 22, paddingVertical: 11, paddingHorizontal: 6, borderWidth: 1, borderColor: '#ffffff40', boxShadow: '0 18px 34px #06293a4d' },
  nav: { width: 44, minHeight: 52, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  top: { borderRadius: 22, paddingHorizontal: 10, paddingTop: 12, paddingBottom: 13, gap: 10, alignItems: 'center', overflow: 'hidden', backgroundColor: '#fff', boxShadow: '0 14px 28px #0b34481f' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 16, borderRadius: 99, backgroundColor: '#E6F0F5' },
  pl: { borderRadius: 18, backgroundColor: '#fff', marginBottom: 10, overflow: 'hidden', boxShadow: '0 8px 20px #0b344824' },
  pch: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingVertical: 8, paddingHorizontal: 10, borderTopWidth: 1, borderColor: C.line, backgroundColor: '#F5F9FB' },
});
