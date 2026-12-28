import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from './app-context';
import { C } from './config';
import { TeamCard } from './Home';
import { allTeams, coming, Found, NextFile, same, search } from './model';
import { fetchNext } from './store';
import { DAYS, dO, hm, loc, MON, per } from './time';
import { Card, Crest, H, Icon, Page, Row, START, T, u } from './ui';

/** «بحث»: اكتب اسم الفريق وافتح صفحته. قبل الكتابة: فرقك، أو فرق تلعب اليوم */
export function FindPage({ bottom, ask }: { bottom: number; ask?: () => void }) {
  const { S, teams: F, days, nt } = useApp(), [q, setQ] = useState(''), [team, setTeam] = useState<Found | null>(null), [next, setNext] = useState<NextFile | null | undefined>();
  useEffect(() => { fetchNext().then(setNext); }, []);
  useEffect(() => { if (!team) return; const b = BackHandler.addEventListener('hardwareBackPress', () => { setTeam(null); return true; }); return () => b.remove(); }, [team]);
  const all = useMemo(() => (F ? allTeams(F) : []), [F]), found = useMemo(() => (F ? search(F, q) : []), [F, q]);
  const start = useMemo(() => {
    if (S.teams.length) return S.teams.map(t => all.find(x => x.i === t.i) ?? { ...t, l: t.l ?? '' });
    const d = days[0]; if (!d) return [];
    const out = [...d.M].sort((a, z) => z.power - a.power).flatMap(m => [m.home, m.away].map(s => all.find(t => same(t, s, m, d.raw, nt)))).filter(t => !!t);
    return [...new Set(out)].slice(0, 6);
  }, [S.teams, all, days, nt]);
  if (team) return <TeamPage t={team} all={all} next={next} back={() => setTeam(null)} bottom={bottom} ask={ask} />;
  const typed = !!q.trim(), rows = typed ? found : start;
  return (
    <Page title="ابحث عن فريق" sub="تظهر لك مبارياته القادمة في صفحة واحدة." bottom={bottom}>
      <View style={z.search}><Icon n="search" s={19} c={C.soft} /><TextInput value={q} onChangeText={setQ} placeholder="اسم الفريق" placeholderTextColor={C.soft} maxFontSizeMultiplier={1.12} autoCorrect={false} returnKeyType="search" style={[START, z.input]} accessibilityLabel="اسم الفريق" />{!!q && <Pressable onPress={() => setQ('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="مسح"><Icon n="x" s={16} c={C.soft} /></Pressable>}</View>
      {!F ? <T c={C.soft} mid style={{ marginTop: 30 }}>جارٍ تحميل الفرق…</T> : <>
        {!typed && rows.length > 0 && <H style={{ marginTop: 6 }}>{S.teams.length ? 'فرقك' : 'فرق تلعب اليوم'}</H>}
        {rows.length > 0 && <Card>{rows.map((t, i) => <Row key={t.i} first={!i} onPress={() => setTeam(t)} label={t.n}><Crest s={42} n={t.n} logo={t.g} color={t.c} f={t.f} /><View style={{ flex: 1, minWidth: 0 }}><T s={15} w={600} n={1}>{t.n}</T>{!!t.l && <T s={12.5} c={C.soft} n={1}>{t.l}</T>}</View><Icon n="left" s={17} c={C.soft} /></Row>)}</Card>}
        {typed && !rows.length && <View style={z.note}><T s={13.5} c={C.soft}>لم نجد هذا الفريق. تأكد من كتابة الاسم، أو جرّب جزءاً منه.</T></View>}
      </>}
    </Page>
  );
}

function TeamPage({ t, all, next, back, bottom, ask }: { t: Found; all: Found[]; next: NextFile | null | undefined; back: () => void; bottom: number; ask?: () => void }) {
  const { S, follow, days, nt, now } = useApp(), { top } = useSafeAreaInsets(), on = S.teams.some(x => x.i === t.i);
  const { near, far } = useMemo(() => coming(t, days, next ?? null, nt, now), [t, days, next, nt, now]);
  const late = !!days[0] && loc(now).d > days[0].raw.date, when = (d: (typeof days)[number]) => (d === days[0] ? (late ? 'الليلة' : 'اليوم') : late ? 'اليوم' : 'غداً');
  const months = useMemo(() => {
    const g = new Map<string, { c: ReturnType<typeof loc>; x: (typeof far)[number] }[]>();
    far.forEach(x => { const c = loc(x.t), k = `في ${MON[+c.d.slice(5, 7) - 1]}${x.t - now < 240 * 864e5 ? '' : ' ' + c.d.slice(0, 4)}`; g.set(k, [...(g.get(k) ?? []), { c, x }]); });
    return [...g];
  }, [far, now]);
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <LinearGradient colors={['#226E92', '#185672']} style={{ paddingTop: top + 14, paddingHorizontal: 18, paddingBottom: 46 }}><View style={u.wide}>
        <Pressable onPress={back} accessibilityRole="button" hitSlop={8} style={z.back}><Icon n="right" s={17} c={C.sky} w={2.5} /><T w={600} c={C.sky}>رجوع</T></Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13, marginTop: 6 }}>
          <Crest s={64} n={t.n} logo={t.g} color={t.c} f={t.f} />
          <View style={{ flex: 1, minWidth: 0 }}><T s={24} w={700} c="#fff" lh={38} fit>{t.n}</T>{!!t.l && <T s={13} c={C.sky} n={1}>{t.l}</T>}</View>
          <Pressable onPress={() => { follow(t); if (!on) ask?.(); }} accessibilityRole="button" accessibilityLabel={on ? `إلغاء متابعة ${t.n}` : `متابعة ${t.n}`} style={[z.follow, on && { backgroundColor: '#ffffff24', borderColor: '#ffffff55' }]}><Icon n={on ? 'check' : 'plus'} s={16} c={on ? '#fff' : C.em} w={2.6} /><T w={700} c={on ? '#fff' : C.em}>{on ? 'تتابعه' : 'متابعة'}</T></Pressable>
        </View>
      </View></LinearGradient>
      <View style={{ flex: 1, marginTop: -24, backgroundColor: C.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 18, paddingBottom: bottom + 28 }}><View style={u.wide}>
          {near.map(({ m, d }, i) => <View key={m.id} style={{ marginBottom: 20 }}><H style={{ marginTop: 0 }}>{`${i ? 'ثم' : 'المباراة القادمة ·'} ${when(d)}`}</H><TeamCard m={m} d={d} /></View>)}
          {months.map(([k, L]) => <View key={k} style={{ marginBottom: 20 }}>
            <H style={{ marginTop: 0 }}>{k}</H>
            {L.map(({ c, x }) => { const o = all.find(a => a.i === x.opp), n = o?.n ?? next?.T[x.opp]?.n ?? '', d = dO(c.d); return (
              <Card key={x.t} style={{ marginBottom: 10 }}><Row first style={{ gap: 9, paddingHorizontal: 11 }}>
                <View style={{ width: 46, alignItems: 'center' }}><T num s={22} lh={26} c={C.em}>{d.getUTCDate()}</T><T s={11} c={C.soft} lh={16}>{DAYS[d.getUTCDay()]}</T></View>
                <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: C.line }} />
                <Crest s={38} n={n} logo={o?.g} color={o?.c} f={o?.f ?? next?.T[x.opp]?.f} />
                <View style={{ flex: 1, minWidth: 0 }}><T s={16.5} w={600} n={1}>{n}</T></View>
                {x.sure ? <View style={{ minWidth: 48, alignItems: 'center' }}><T num s={19} lh={23}>{hm(c)}</T><T s={11.5} c={C.soft} lh={17}>{c.h < 5 ? 'ليلاً' : per(c)}</T></View> : <T s={11.5} c={C.soft} lh={17} mid>{'الوقت\nيُحدد لاحقاً'}</T>}
              </Row><View style={z.strip}>
                <T s={11.5} c={C.soft} lh={18}>{x.l}</T>
                {!!x.v && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}><Icon n="pin" s={14} c={C.em} /><T s={11.5} w={500} c={C.em} lh={18} style={{ flexShrink: 1 }}>{x.v}</T></View>}
              </View></Card>); })}
          </View>)}
          {far.length > 0 ? <T s={12} c={C.soft} mid>تظهر القناة والمعلق قبل المباراة بيوم بعد إعلانهما.</T> : next === undefined ? <T c={C.soft} mid style={{ marginTop: 12 }}>جارٍ تحميل المباريات…</T>
            : <View style={z.note}><T s={13.5} c={C.soft}>{next === null ? 'تعذّر تحميل المباريات القادمة. تأكد من اتصالك بالإنترنت.' : next.X.includes(t.i) ? 'تظهر مباريات هذا الفريق هنا قبل موعدها بيوم.' : near.length ? 'لم تُعلن مباريات أخرى للفريق حتى الآن.' : 'لا توجد مباريات قادمة معلنة للفريق حتى الآن. تظهر هنا فور إعلانها.'}</T></View>}
        </View></ScrollView>
      </View>
    </View>
  );
}
const z = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 50, borderRadius: 15, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, marginBottom: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontFamily: 'Alexandria_400Regular', fontSize: 16, lineHeight: 30, color: C.ink, outlineStyle: 'none' as never },
  note: { padding: 14, borderRadius: 16, backgroundColor: C.mist },
  strip: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 10, backgroundColor: C.mist, paddingHorizontal: 15, paddingTop: 6, paddingBottom: 8 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 34 },
  follow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 42, borderRadius: 99, paddingHorizontal: 17, backgroundColor: '#fff', borderWidth: 1, borderColor: '#fff' },
});
