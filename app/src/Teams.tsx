import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useApp } from './app-context';
import { C } from './config';
import { Pick, search, TeamList } from './model';
import { teamsCnt } from './time';
import { Btn, Card, Crest, Icon, Name, Page, Row, START, T } from './ui';

/** «اختر فرقك»: دول ثم فرق، والباقي بالبحث */
export function TeamsPage({ back, first, done }: { back?: () => void; first?: boolean; done?: () => void }) {
  const { S, teams: F, follow } = useApp(), { width } = useWindowDimensions();
  const [tab, setTab] = useState('gulf'), [list, setList] = useState<TeamList | null>(null), [q, setQ] = useState('');
  const has = (t: Pick) => S.teams.some(x => x.i === t.i), found = useMemo(() => (F ? search(F, q) : []), [F, q]);
  const cell = (Math.min(width, 672) - 32 - 20) / 3 - 0.5, n = S.teams.length;
  const foot = first ? <View style={{ gap: 2 }}><Btn label={n ? `متابعة · ${teamsCnt(n)}` : 'متابعة'} onPress={done!} />{!n && <Pressable onPress={done} accessibilityRole="button" style={{ minHeight: 40, justifyContent: 'center' }}><T s={14} w={600} c={C.em} mid>تخطي</T></Pressable>}</View> : undefined;
  const sec = F?.sections.find(s => s.id === tab);
  if (list) return (
    <Page title={list.t} sub={list.s.startsWith('22') || tab === 'nt' ? teamsCnt(list.c.length) : `${list.s} · ${teamsCnt(list.c.length)}`} back={() => setList(null)} foot={foot}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {list.c.map(t => { const on = has(t); return (
          <Pressable key={t.i} onPress={() => follow(t)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={t.n} style={[z.cell, { width: cell }, on && { borderColor: C.em, backgroundColor: '#E4F1F7' }]}>
            <Crest s={48} n={t.n} logo={t.g} color={t.c} f={t.f} /><Name s={13}>{t.n}</Name>
            {on && <View style={z.tick}><Icon n="check" s={13} c="#fff" w={3} /></View>}
          </Pressable>); })}
      </View>
    </Page>
  );
  return (
    <Page title="اختر فرقك" sub="تظهر مبارياتهم أولاً، ونذكّرك قبلها." back={back} foot={foot}>
      <View style={z.search}><Icon n="search" s={19} c={C.soft} /><TextInput value={q} onChangeText={setQ} placeholder="ابحث عن فريق" placeholderTextColor="#6D8591" maxFontSizeMultiplier={1.12} autoCorrect={false} style={[START, z.input]} accessibilityLabel="ابحث عن فريق" />{!!q && <Pressable onPress={() => setQ('')} hitSlop={12} accessibilityLabel="مسح"><Icon n="x" s={16} c={C.soft} /></Pressable>}</View>
      {q.trim() ? (found.length ? <>
        <Card>{found.map((t, i) => <Row key={t.i} first={!i} onPress={() => follow(t)}><Crest s={42} n={t.n} logo={t.g} color={t.c} f={t.f} /><View style={{ flex: 1, minWidth: 0 }}><T s={15} w={600} n={1}>{t.n}</T><T s={12.5} c={C.soft} n={1}>{t.l}</T></View><View style={[z.add, has(t) && { backgroundColor: '#E4F1F7' }]}><T s={13} w={600} c={has(t) ? C.em : '#fff'}>{has(t) ? 'تتابعه' : 'متابعة'}</T></View></Row>)}</Card>
        {found.slice(0, 6).some(t => t.p) && <View style={z.note}><T s={13} c={C.soft}>بعض هذه الفرق قد لا تظهر كل مبارياتها. تظهر مباريات الفريق التي لها قناة ناقلة معروفة.</T></View>}
      </> : <View style={z.note}><T s={13.5} c={C.soft}>لم نجد هذا الفريق. يظهر في البحث عندما تُضاف له مباراة في الجدول.</T></View>)
        : !F ? <T s={14} c={C.soft} mid style={{ marginTop: 30 }}>جارٍ تحميل الفرق…</T> : <>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>{F.sections.map(s => <Pressable key={s.id} onPress={() => setTab(s.id)} accessibilityRole="tab" accessibilityState={{ selected: s.id === tab }} style={[z.tab, s.id === tab && { backgroundColor: C.em }]}><T s={13} w={600} c={s.id === tab ? '#fff' : C.soft} n={1}>{s.t}</T></Pressable>)}</View>
          {n > 0 && <View style={{ marginBottom: 14 }}><T s={14} w={700} style={{ marginBottom: 6 }}>فرقك</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{S.teams.map(t => <Pressable key={t.i} onPress={() => follow(t)} accessibilityRole="button" accessibilityLabel={`إلغاء متابعة ${t.n}`} style={z.mine}><Crest s={26} n={t.n} logo={t.g} color={t.c} f={t.f} /><T s={13} w={600}>{t.n}</T><Icon n="x" s={13} c={C.soft} /></Pressable>)}</View></View>}
          <Card>{sec?.lists.map((l, i) => { const mine = l.c.filter(has), show = [...mine, ...l.c.filter(t => !has(t) && (t.g || t.f))].slice(0, 3); return (
            <Row key={l.t} first={!i} onPress={() => setList(l)}><View style={{ flex: 1 }}><T s={15.5} w={700}>{l.t}</T><T s={12.5} c={mine.length ? C.em : C.soft} w={mine.length ? 600 : 400}>{mine.length ? mine.length === 1 ? `تتابع ${mine[0].n}` : `تتابع ${mine.length === 2 ? 'فريقين' : teamsCnt(mine.length)}` : teamsCnt(l.c.length)}</T></View>
              <View style={{ flexDirection: 'row' }}>{show.map((t, j) => <View key={t.i} style={{ marginStart: j ? -9 : 0 }}><Crest s={34} n={t.n} logo={t.g} color={t.c} f={t.f} /></View>)}</View><Icon n="left" s={17} c={C.soft} /></Row>); })}</Card>
        </>}
    </Page>
  );
}
const z = StyleSheet.create({
  cell: { alignItems: 'center', gap: 7, paddingTop: 13, paddingBottom: 10, paddingHorizontal: 6, borderRadius: 16, backgroundColor: '#fff', borderWidth: 2, borderColor: '#fff' },
  tick: { position: 'absolute', top: 7, start: 7, width: 21, height: 21, borderRadius: 11, backgroundColor: C.em, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 50, borderRadius: 15, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, marginBottom: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontFamily: 'Alexandria_400Regular', fontSize: 16, lineHeight: 30, color: C.ink, outlineStyle: 'none' as never },
  tab: { flex: 1, minHeight: 40, borderRadius: 99, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E6F0F5' },
  add: { minHeight: 34, borderRadius: 99, paddingHorizontal: 15, justifyContent: 'center', backgroundColor: C.em },
  note: { marginTop: 12, padding: 14, borderRadius: 16, backgroundColor: '#BFD6E2' },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 38, paddingStart: 6, paddingEnd: 12, borderRadius: 99, backgroundColor: '#fff' },
});
