import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { addToCalendar } from './calendar';
import { useApp } from './app-context';
import { BAR, C } from './config';
import { ChFoot, MatchRow, moved, Pens } from './Home';
import { Channel, chs, Day, Match, sameCh, scorers, shown, st, watch, where, word } from './model';
import { ShareView } from './Share';
import { cnt, hm, per, TZ } from './time';
import { Btn, Card, Chip, END, H, Icon, LeagueTag, Moved, Name, Row, Score, Status, T, TeamCrest, u } from './ui';
import { LinearGradient } from 'expo-linear-gradient';

const Mic = ({ n }: { n: string }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}><View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}><Icon n="mic" s={15} /></View><T s={14} w={700} style={{ flexShrink: 1 }}>{n}</T></View>;
/** مربع القناة نفسه زر: إطاره بارز لأنه يفتح منصتها الرسمية (التطبيق لو موجود على الجهاز، وإلا الموقع) */
const Open = ({ x, to }: { x: Channel; to: [string, string] }) => <Pressable onPress={() => Linking.openURL(to[1]).catch(() => {})} accessibilityRole="link" accessibilityLabel={`${x[0]}، شاهد على ${to[0]}`} hitSlop={8}
  style={({ pressed }) => ({ borderRadius: 11, borderWidth: 1.5, borderColor: C.em, backgroundColor: pressed ? C.press : '#fff', boxShadow: pressed ? 'none' : `0 3px 0 ${C.em}, 0 6px 10px #0b344833`, transform: [{ translateY: pressed ? 3 : 0 }] })}><View pointerEvents="none" style={{ paddingVertical: 3, paddingHorizontal: 1 }}><Chip x={x} bare /></View></Pressable>;
const Back = ({ label, go }: { label: string; go: () => void }) => <Pressable onPress={go} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 40, marginTop: -8, alignSelf: 'flex-start' }}><Icon n="right" s={16} w={2.5} /><T s={14} w={600} c={C.em}>{label}</T></Pressable>;

/** تفاصيل المباراة: الملعب، القنوات والمعلقون، التقويم والمشاركة */
export function MatchSheet({ m, d, hour }: { m: Match; d: Day; hour?: number }) {
  const { S, now, sheet, bell, belled } = useApp(), [note, setNote] = useState('');
  const s = st(m, d.raw.built, now), sh = shown(m, s), T_ = d.raw.teams, com = m.com ?? {}, P = S.prov ? d.raw.providers[S.prov] : undefined, any = Object.keys(com).length > 0 || !!m.cm?.length, mv = moved(m, s, true), at = P ? where(m, d.raw, S.prov!) : null;
  const side = (k: string) => <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 8 }}><TeamCrest t={T_[k]} s={64} /><Name s={16} w={700}>{T_[k].ar}</Name></View>;
  const on = belled(m), gl = scorers(m, s);
  return (
    <View>
      {hour !== undefined && <Back label={`كل مباريات الساعة ${hour || 12}`} go={() => sheet({ k: 'hour', h: hour })} />}
      <View style={{ paddingHorizontal: 40 }}><LeagueTag raw={d.raw} id={m.league} mid /></View>
      <View style={{ flexDirection: 'row', marginTop: 16, marginBottom: 16 }}>
        {side(m.home)}
        <View style={{ position: 'absolute', start: 0, end: 0, top: 0, height: 64, alignItems: 'center', justifyContent: 'center' }}>{sh ? <Score v={m.score!} s={26} /> : <T num s={26} lh={31}>{hm(m.c)}</T>}<Status s={s} label={s === 'up' ? per(m.c) : word(m, s)} size={13} /></View>
        {side(m.away)}
      </View>
      {mv ? <View style={{ marginTop: -6, marginBottom: 14 }}><Moved label={mv} /></View> : null}
      {m.pens && s === 'ft' ? <View style={{ marginBottom: 14 }}><Pens p={m.pens} /></View> : null}
      {gl && <View style={{ flexDirection: 'row', marginBottom: 16 }}>
        {gl.map((x, i) => <View key={i} style={[{ flex: 1, minWidth: 0, gap: 6 }, i ? { paddingStart: 12, borderStartWidth: 1, borderColor: C.line } : { paddingEnd: 12 }]}>
          {x.map((g, j) => <View key={j} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><T s={14} w={500} lh={22} style={{ flex: 1 }}>{g.n}</T><T num s={15} lh={22} c={C.em} style={[END, { maxWidth: '50%' }]}>{g.t.map(t => `\u200e${t}'\u200e`).join('\u200f  ·  \u200f')}</T></View>)}
        </View>)}
      </View>}
      {!!m.v && <Card><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}><View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: C.mist, alignItems: 'center', justifyContent: 'center' }}><Icon n="pin" s={25} w={1.8} /></View><View style={{ flex: 1 }}><T s={12.5} c={C.soft} lh={18}>الملعب</T><T s={15.5} w={700} lh={23}>{m.v}</T></View></View></Card>}
      <H>القنوات والمعلقون</H>
      <Card>
        {chs(m, d.raw).map((c, i) => {
          if (c === 'na') return <Row key={c} first={!i}><T>لم تُعلن القناة الناقلة.</T></Row>;
          const x = d.raw.channels[c], to = watch(c, m, d.raw, s), n = P && S.prov !== 'app' ? x[3][S.prov!] : 0;
          return (
            <View key={c} style={[u.row, !!i && { borderTopWidth: 1, borderColor: C.line }]}>
              <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                {to ? <Open x={x} to={to} /> : <Chip x={x} />}{com[c] ? <Mic n={com[c]} /> : x[4] === x[0] ? <T s={14} c={C.soft}>مشاهدة عبر التطبيق</T> : any || s === 'ft' ? null : <T s={14} c={C.soft}>لم يُعلن المعلق</T>}
              </View>
              {!!n && <View style={{ alignItems: 'center', maxWidth: '46%' }}><T s={12} c={C.soft} lh={17} mid>رقم القناة</T><T num s={21} c={C.em}>{n}</T></View>}
            </View>
          );
        })}
        {m.cm?.length ? <Row><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{m.cm.map(n => <Mic key={n} n={n} />)}</View></Row> : null}
      </Card>
      {P && !at ? <View style={{ height: 14 }} /> : <Pressable onPress={() => sheet({ k: 'device', from: { k: 'match', id: m.id, hour } })} accessibilityRole="button" accessibilityLabel={at ? `${at.t}، تغيير الجهاز` : undefined} style={{ minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
        {at ? <><View style={{ width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: at.ok ? C.em : C.mist }}><Icon n={at.ok ? 'check' : 'tv'} s={13} w={at.ok ? 3 : 2} c={at.ok ? '#fff' : C.em} /></View><T s={13.5} w={600} style={{ flexShrink: 1 }}>{at.t}</T><T s={13} w={600} c={C.em} style={{ textDecorationLine: 'underline' }}>تغيير</T></> : <T s={13.5} w={600} c={C.em} mid>اختر جهازك ليظهر رقم القناة عليه</T>}
      </Pressable>}
      {s === 'up' && <Btn label={on ? 'التنبيه مفعّل · إلغاء' : 'ذكّرني قبل المباراة'} icon="bell" ghost={on} onPress={() => bell(m)} style={{ marginBottom: 10 }} />}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {s === 'up' && <Btn label="أضف للتقويم" icon="cal" ghost style={{ flex: 1 }} onPress={async () => setNote(await addToCalendar(m, d))} />}
        <Btn label="شارك المباراة" icon="share" ghost={s === 'up'} style={{ flex: 1 }} onPress={() => sheet({ k: 'share', id: m.id })} />
      </View>
      {!!note && <T s={13} c={C.soft} mid style={{ marginTop: 10 }}>{note}</T>}
    </View>
  );
}
/** ساعة فيها أكثر من مباراة */
export function HourSheet({ h, d }: { h: number; d: Day }) {
  const { sheet } = useApp(), g = [...d.H[h]].sort((a, b) => a.t - b.t || b.power - a.power), L = [...new Set(g.map(m => m.league))].map(l => g.filter(m => m.league === l)), one = new Set(g.map(m => per(m.c))).size < 2;
  return (
    <View>
      <T s={18} w={700} mid>{`مباريات الساعة ${h || 12}${one ? ' ' + per(g[0].c) : ''}`}</T><T s={12.5} c={C.soft} mid style={{ marginBottom: 14 }}>{`${cnt(g.length)} · اختر المباراة لمعرفة الملعب والمعلق`}</T>
      {L.map(x => { const same = sameCh(x); return (
        <View key={x[0].league} style={{ borderRadius: 18, backgroundColor: '#fff', marginBottom: 10, overflow: 'hidden' }}>
          <LinearGradient colors={BAR} start={{ x: 1, y: 0 }} end={{ x: 0, y: 0 }} style={{ paddingVertical: 8, paddingHorizontal: 11 }}><LeagueTag raw={d.raw} id={x[0].league} c="#fff" /></LinearGradient>
          {x.map((m, i) => <MatchRow key={m.id} m={m} d={d} first={!i} foot={!same} time open={() => sheet({ k: 'match', id: m.id, hour: h })} />)}
          {same && <ChFoot m={x[0]} d={d} />}
        </View>); })}
    </View>
  );
}
const Radio = ({ on }: { on: boolean }) => <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: on ? 7 : 2, borderColor: on ? C.em : '#0b243140' }} />;
/** جهاز المشاهدة والتوقيت */
export function DeviceSheet({ d, done }: { d: Day | null; done: () => void }) {
  const { S, set } = useApp(), [zones, setZones] = useState(false);
  if (zones) return (
    <View><Back label="رجوع" go={() => setZones(false)} /><T s={18} w={700} style={{ marginBottom: 10 }}>توقيت المباريات</T>
      <Card>{[['', 'تلقائي حسب جهازك'], ...Object.entries(TZ)].map(([k, v], i) => <Row key={k} first={!i} onPress={() => { set({ tz: k }); setZones(false); }}><T s={15} w={600}>{v}</T><Radio on={S.tz === k} /></Row>)}</Card></View>
  );
  return (
    <View>
      <T s={18} w={700} style={{ paddingEnd: 40 }}>على أي جهاز تشاهد؟</T><T s={12.5} c={C.soft} style={{ marginTop: 2, marginBottom: 14 }}>يظهر رقم القناة على جهازك داخل تفاصيل كل مباراة.</T>
      <Card>{Object.entries(d?.raw.providers ?? {}).map(([k, v], i) => <Row key={k} first={!i} onPress={() => set({ prov: k })} style={S.prov === k && { backgroundColor: C.press }}><View style={{ flex: 1 }}><T s={15} w={600}>{v[0]}</T><T s={13} c={C.soft}>{v[1]}</T></View><Radio on={S.prov === k} /></Row>)}</Card>
      <H>توقيت المباريات</H>
      <Card><Row first onPress={() => setZones(true)}><T s={15} w={600}>{S.tz ? TZ[S.tz] : 'تلقائي حسب جهازك'}</T><Icon n="left" s={17} c={C.soft} /></Row></Card>
      <Btn label="تم" onPress={done} style={{ marginTop: 18 }} />
    </View>
  );
}
export { ShareView };
