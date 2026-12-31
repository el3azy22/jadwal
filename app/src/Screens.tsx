import { Image } from 'expo-image';
import Constants from 'expo-constants';
import React from 'react';
import { Linking, View } from 'react-native';
import { useApp } from './app-context';
import { Founder } from './Home';
import { C, CRESTS, PRIVACY } from './config';
import { families } from './model';
import { Perm } from './notify';
import { plan } from './reminders';
import { ap, hm, loc, longDay, tzName } from './time';
import { END, Btn, Card, ChLogo, Crest, DARK, H, Icon, IconName, ownLogo, OwnLogo, Page, Row, Seg, T, TeamCrest, Toggle } from './ui';

export function Reminders({ bottom, perm, ask }: { bottom: number; perm: Perm; ask: () => void }) {
  const { S, set, days, nt, now, page, bell, goals } = useApp(), P = plan({ ...S, remind: true }, days, nt, now);
  const Tog = ({ l, k, first }: { l: string; k: 'ch' | 'com'; first?: boolean }) => <Row first={first}><T s={15} w={600}>{l}</T><Toggle on={S[k]} set={v => set({ [k]: v })} label={l} /></Row>;
  return (
    <Page title="تنبيهاتي" sub={goals ? 'نذكّرك قبل المباراة، ونخبرك بالأهداف والأشواط.' : 'نذكّرك قبل المباراة، حتى لو التطبيق مغلق.'} bottom={bottom}>
      {perm !== 'granted' && <Card style={{ marginBottom: 14, padding: 14, gap: 10 }}><T s={14.5} w={600}>{perm === 'denied' ? 'التنبيهات مغلقة من إعدادات الجهاز.' : 'اسمح بالتنبيهات حتى نذكّرك قبل المباراة.'}</T><Btn label={perm === 'denied' ? 'افتح إعدادات الجهاز' : 'السماح بالتنبيهات'} icon="bell" onPress={() => (perm === 'denied' ? Linking.openSettings() : ask())} /></Card>}
      <Card><Row first><T s={15} w={600}>تنبيه قبل المباراة</T><Toggle on={S.remind} set={v => set({ remind: v })} label="تنبيه قبل المباراة" /></Row>
        {goals && <Row><T s={15} w={600}>تنبيه الأهداف والأشواط</T><Toggle on={S.goals} set={v => set({ goals: v })} label="تنبيه الأهداف والأشواط" /></Row>}</Card>
      {S.remind && <>
        <H>كم دقيقة قبل المباراة؟</H><Card style={{ padding: 8 }}><Seg v={S.lead} set={v => set({ lead: v })} opts={[[10, '10 دقائق'], [30, '30 دقيقة'], [60, '60 دقيقة']]} /></Card>
        <H>ما يظهر في التنبيه</H><Card><Tog first l="القناة الناقلة" k="ch" /><Tog l="المعلق" k="com" /></Card>
      </>}
      {(S.remind || (goals && S.goals)) && <>
        <H>{goals ? 'لأي فرق؟' : 'لمن نذكّرك؟'}</H>
        <Card>{S.teams.map((t, i) => <Row key={t.i} first={!i}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}><Crest s={36} n={t.n} logo={t.g} color={t.c} f={t.f} /><T s={15} w={600} n={1} style={{ flex: 1 }}>{t.n}</T></View><Toggle on={!t.off} set={v => set({ teams: S.teams.map(x => (x.i === t.i ? { ...x, off: !v } : x)) })} label={t.n} /></Row>)}
          <Row first={!S.teams.length} onPress={() => page('teams')} style={{ justifyContent: 'flex-start', gap: 8 }}><Icon n="plus" s={18} w={2.5} /><T s={15} w={600} c={C.em}>أضف فريقاً</T></Row></Card>
      </>}
      {S.remind && <>
        <H>التنبيهات القادمة</H>
        {P.length ? <Card>{P.map((p, i) => { const d = days.find(x => x.M.includes(p.m))!, a = loc(p.at); return (
          <Row key={p.id} first={!i} style={{ gap: 9 }}><View style={{ flexDirection: 'row', gap: 3 }}><TeamCrest t={d.raw.teams[p.m.home]} s={32} /><TeamCrest t={d.raw.teams[p.m.away]} s={32} /></View>
            <View style={{ flex: 1, minWidth: 0 }}><T s={13.5} w={600} fit>{`${d.raw.teams[p.m.home].ar} × ${d.raw.teams[p.m.away].ar}`}</T><T s={12} c={C.soft} n={1}>{`ينبهك ${hm(a)} ${ap(a)} · ${longDay(a.d).split(' ')[0]}`}</T></View>
            <Toggle on set={() => bell(p.m)} label="تنبيه المباراة" /></Row>); })}</Card>
          : <Card style={{ padding: 16 }}><T s={14} c={C.soft}>{S.teams.length ? 'لا توجد مباريات قادمة لفرقك اليوم أو غداً. نجهّز التنبيه عندما تُضاف المباراة إلى الجدول.' : 'اختر فريقك، أو اضغط الجرس عند أي مباراة في الجدول.'}</T></Card>}
        <T s={12} c={C.soft} style={{ marginTop: 10 }}>التنبيهات تُجهّز من جدول اليوم والغد. افتح التطبيق مرة كل يومين على الأقل حتى لا يفوتك تنبيه.</T>
      </>}
    </Page>
  );
}
export function Channels({ back }: { back: () => void }) {
  const { S, set, day, days } = useApp(), raw = (day ?? days[0])?.raw, F = raw ? families(raw) : [];
  return (
    <Page title="قنواتي" sub="اختر القنوات المتوفرة عندك، ونعرض لك مبارياتها." back={back} foot={<Btn label="عرض مباريات قنواتي" onPress={() => { set({ onlyMine: S.chans.length > 0 }); back(); }} />}>
      <Card>{F.map((f, i) => { const on = S.chans.includes(f.id), go = (v: boolean) => { const chans = v ? [...S.chans, f.id] : S.chans.filter(x => x !== f.id); set({ chans, onlyMine: chans.length ? S.onlyMine : false }); }, own = ownLogo(f.n, f.logo || 0), li = CRESTS && f.logo ? DARK[f.logo] : undefined, dark = !own && !li && !!f.dark; return (
        <Row key={f.id} first={!i} onPress={() => go(!on)}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
          <View style={{ width: 74, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: dark ? C.deep : C.line, backgroundColor: dark ? C.deep : '#fff' }}>{own ? <OwnLogo o={own} h={own[1] > 2 ? 18 : 26} /> : li ? <Image source={li[0]} contentFit="contain" style={{ width: 60, height: Math.min(20, 60 / li[1]) }} /> : CRESTS && f.logo ? <ChLogo id={f.logo} h={20} max={60} /> : <Icon n="tv" s={18} c={dark ? '#fff' : C.soft} />}</View>
          <T s={15} w={600} style={{ flex: 1 }} n={1}>{f.n}</T></View><Toggle on={on} set={go} label={f.n} /></Row>); })}</Card>
    </Page>
  );
}
export function SettingsScreen({ bottom }: { bottom: number }) {
  const { S, day, days, page, sheet } = useApp(), prov = S.prov ? (day ?? days[0])?.raw.providers[S.prov]?.[0] : '';
  const Item = ({ i, l, v, go, first }: { i: IconName; l: string; v?: string; go: () => void; first?: boolean }) => <Row first={first} onPress={go}><Icon n={i} s={21} /><T s={15} w={600}>{l}</T><T s={13} c={C.soft} n={1} style={{ flex: 1, ...END }}>{v}</T><Icon n="left" s={16} c={C.soft} /></Row>;
  return (
    <View style={{ flex: 1 }}><Page title="الإعدادات" sub="فرقك وقنواتك وجهازك." bottom={bottom}>
      <Card><Item first i="star" l="فرقي" v={S.teams.length ? S.teams.map(t => t.n).join('، ') : 'لم تختر بعد'} go={() => page('teams')} /><Item i="tv" l="قنواتي" v={S.chans.length ? String(S.chans.length) : 'الكل'} go={() => page('chans')} /></Card>
      <H>المشاهدة</H><Card><Item first i="sliders" l="جهازك" v={prov || 'لم تختر بعد'} go={() => sheet({ k: 'device' })} /><Item i="globe" l="التوقيت" v={tzName()} go={() => sheet({ k: 'device' })} /></Card>
      <H>عن التطبيق</H><Card><Item first i="shield" l="سياسة الخصوصية" go={() => Linking.openURL(PRIVACY)} /></Card>
      <View style={{ borderRadius: 20, overflow: 'hidden', marginTop: 18 }}><View style={{ marginTop: -26 }}><Founder /></View></View>
      <T s={12} c={C.soft} mid style={{ marginTop: 12 }}>{`جدول المباريات ${Constants.expoConfig?.version ?? ''}`}</T>
      <T s={14} w={700} c={C.em} mid style={{ marginTop: 6 }}>وصل التعديل</T>
    </Page></View>
  );
}
