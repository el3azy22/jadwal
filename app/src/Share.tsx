import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import React, { ComponentRef, useRef, useState } from 'react';
import { PixelRatio, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Defs, LinearGradient as SLG, Rect, Stop } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { useApp } from './app-context';
import { chs, Day, Match, shown, st, word } from './model';
import { hm, longDay, per, tzName } from './time';
import { Btn, Chip, Chips, Crest3D, Fill, Icon, LeagueLogo, Name, Score, Status, T } from './ui';

const BG = require('../assets/watch/card.jpg'), ICE = '#CDEBF7';
/** نصف قطر الساعة ومركزها في البطاقة (360×480)، نفس أرقام tools/bake_card.py */
const RW = 176, CX = 180, CY = 236;

/** بطاقة 3:4 لإكس وإنستغرام والواتساب: ساعتنا من قريب، النتيجة في الميناء، وعلامة حمرا على وقت المباراة */
export function ShareCard({ m, d, w }: { m: Match; d: Day; w: number }) {
  const { now } = useApp(), k = w / 360, s = st(m, d.raw.built, now), sh = shown(m, s), T_ = d.raw.teams, coms = [...new Set([...chs(m, d.raw).map(c => m.com?.[c]), ...(m.cm ?? [])].filter(Boolean))] as string[];
  const W = s === 'ft' ? m.pens ?? m.score : null, lost = (i: 0 | 1) => !!W && W[i] < W[1 - i];
  // قناتين ومعلقهن مب واحد: كل معلق تحت قناته
  const list = chs(m, d.raw).filter(c => c !== 'na'), own = list.length === 2 && coms.length > 0 && !m.cm?.length && m.com?.[list[0]] !== m.com?.[list[1]];
  const at = (x: number, y: number, W_: number) => ({ position: 'absolute' as const, start: x * k, top: y * k, width: W_ * k });
  const line = (n: 'pin' | 'mic', t: string, max: number, size = 12) => <View key={n + t} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 * k, maxWidth: max * k }}><Icon n={n} s={14 * k} c="#BFE3F2" /><T s={size * k} w={500} c={n === 'pin' ? '#DDF0F8' : '#fff'} fit style={{ flexShrink: 1 }}>{t}</T></View>;
  const side = (i: 0 | 1) => { const t = T_[i ? m.away : m.home]; return (
    <View key={i} style={[at(i ? 180 : 68, 151, 112), { alignItems: 'center' }]}>
      <Crest3D t={t} s={76 * k} />
      <Name s={(t.ar.length > 18 ? 13 : 17) * k} w={700} c="#fff" style={{ marginTop: 5 * k, height: 25 * k, justifyContent: 'center' }}>{t.ar}</Name>
    </View>); };
  const goals = (i: 0 | 1) => <View key={i + 2} style={at(i ? 190 : 78, 256, 92)}><T num s={72 * k} lh={78 * k} c="#fff" mid style={{ opacity: lost(i) ? 0.5 : 1 }}>{m.score![i]}</T></View>;
  const a = ((m.c.h % 12) + m.c.m / 60) * 30, y = CY - 0.735 * RW;
  return (
    <View style={{ width: w, height: (w * 4) / 3, overflow: 'hidden', backgroundColor: '#185672' }}>
      <Image source={BG} style={StyleSheet.absoluteFill} contentFit="cover" />
      <Fill viewBox="0 0 360 480"><Defs><SLG id="rd" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#FF7460" /><Stop offset="0.5" stopColor="#E0402C" /><Stop offset="1" stopColor="#A81D0D" /></SLG></Defs>
        {[14, 11, 8].map(q => <Rect key={q} x={CX - q / 2 - 1.5} y={y - 12.5 - q / 3} width={q + 3} height={25 + q / 1.5} rx={q / 2} fill="#FF4A30" opacity={0.12} transform={`rotate(${a} ${CX} ${CY})`} />)}
        <Rect x={CX - 3.3} y={y - 12.5} width={6.6} height={25} rx={1.5} fill="url(#rd)" transform={`rotate(${a} ${CX} ${CY})`} />
      </Fill>
      <View style={{ alignItems: 'center', paddingTop: 9 * k, paddingHorizontal: 16 * k, gap: 3 * k }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 * k }}><Image source={require('../assets/icon.png')} style={{ width: 27 * k, height: 27 * k, borderRadius: 7 * k }} /><T s={17 * k} w={700} c="#fff" lh={27 * k}>جدول المباريات</T></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 * k, maxWidth: '100%' }}><LeagueLogo raw={d.raw} id={m.league} s={0.6 * k} /><T s={11 * k} w={500} c={ICE} lh={17 * k} fit style={{ flexShrink: 1 }}>{`${d.raw.leagues[m.league].ar}  ·  ${longDay(m.c.d)}`}</T></View>
      </View>
      {side(0)}{side(1)}
      {sh ? <>{goals(0)}{goals(1)}
        <View style={[at(146, 256, 68), { height: 78 * k, alignItems: 'center', justifyContent: 'center' }]}>{s === 'live' ? <Status s={s} label={word(m, s)} size={11 * k} /> : <T s={(m.pens ? 10.5 : 12) * k} w={600} c={ICE} mid lh={16 * k}>{m.pens ? 'ركلات\nالترجيح' : word(m, s)}</T>}{m.pens && s === 'ft' ? <Score v={m.pens} s={15 * k} c="#fff" /> : null}</View></>
        : <View style={at(60, 254, 240)}><T num s={58 * k} lh={64 * k} c="#fff" mid>{hm(m.c)}</T><T s={11.5 * k} w={600} c={ICE} mid>{s === 'up' ? `${per(m.c)} ${tzName()}` : word(m, s)}</T></View>}
      <View style={[at(12, 386, 336), { height: 71 * k, alignItems: 'center', justifyContent: 'center', gap: 5 * k }]}>
        {own ? <View style={{ flexDirection: 'row', alignSelf: 'stretch' }}>{list.map((c, i) => <View key={c} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 4 * k, paddingHorizontal: 6 * k, borderStartWidth: i ? 1 : 0, borderColor: '#ffffff33' }}><Chip x={d.raw.channels[c]} />{m.com?.[c] ? line('mic', m.com[c], 152) : null}</View>)}</View>
          : <>{list.length > 0 && <Chips m={m} raw={d.raw} mid />}{coms.length > 0 && line('mic', coms.slice(0, 2).join('، '), 320)}</>}
        {m.v ? line('pin', m.v, 320, 11) : null}
      </View>
      <T s={11 * k} w={500} c="#ffffffbf" mid style={{ position: 'absolute', start: 0, end: 0, bottom: 4 * k, writingDirection: 'ltr' }}>el3azy.com/jadwal</T>
    </View>
  );
}
export function ShareView({ m, d }: { m: Match; d: Day }) {
  const ref = useRef<ComponentRef<typeof View>>(null), { height, width } = useWindowDimensions(), [err, setErr] = useState(''), w = Math.min(360, width - 40, (height - 250) * 0.75);
  const go = async () => {
    try {
      // المقاس هني بالنقاط، والجهاز يضربه في كثافة الشاشة: الناتج 1080×1440
      const r = PixelRatio.get(), uri = await captureRef(ref, { format: 'png', quality: 1, width: 1080 / r, height: 1440 / r });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'شارك المباراة' });
    } catch { setErr('تعذّرت المشاركة. أعد المحاولة.'); }
  };
  return (
    <View style={{ alignItems: 'center' }}>
      <T s={18} w={700} style={{ marginBottom: 14 }}>شارك المباراة</T>
      <View style={{ borderRadius: 22, overflow: 'hidden', boxShadow: '0 14px 30px #0b34483d' }}><View ref={ref} collapsable={false}><ShareCard m={m} d={d} w={w} /></View></View>
      <Btn label="مشاركة" icon="share" onPress={go} style={{ alignSelf: 'stretch', marginTop: 16 }} />
      {!!err && <T s={13} mid style={{ marginTop: 8 }}>{err}</T>}
    </View>
  );
}
