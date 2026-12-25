import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import React, { ComponentRef, useRef, useState } from 'react';
import { PixelRatio, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Defs, LinearGradient as SLG, Rect, Stop } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { useApp } from './app-context';
import { chs, Day, Match, shown, st, word } from './model';
import { hm, longDay, per, tzName } from './time';
import { Btn, Chip, Crest3D, Fill, Icon, LeagueLogo, Name, ownLogo, Score, Status, T } from './ui';

const BG = require('../assets/watch/card.jpg'), ICE = '#CDEBF7';
/** نصف قطر الساعة ومركزها في البطاقة (360×480)، نفس أرقام tools/bake_card.py */
const RW = 140, CX = 180, CY = 200;

/** بطاقة 3:4 لإكس وإنستغرام والواتساب: النتيجة في الميناء، علامة حمرا على وقت المباراة، وتحت الساعة كل قناة وجنبها معلقها */
export function ShareCard({ m, d, w }: { m: Match; d: Day; w: number }) {
  const { now } = useApp(), k = w / 360, s = st(m, d.raw.built, now), sh = shown(m, s), T_ = d.raw.teams;
  const W = s === 'ft' ? m.pens ?? m.score : null, lost = (i: 0 | 1) => !!W && W[i] < W[1 - i];
  const list = chs(m, d.raw).filter(c => c !== 'na'), n = list.length, com = m.com ?? {}, all = [...new Set([...list.map(c => com[c]), ...(m.cm ?? [])].filter(Boolean))] as string[];
  // معلق واحد على كل القنوات، أو ما نعرف قناته: القنوات فوق بعض والاسم جنبها كلها
  const joint = all.length > 0 && (!!m.cm?.length || (n > 1 && list.every(c => com[c] === all[0]))), named = joint ? [] : list.filter(c => com[c]), left = joint ? [] : list.filter(c => !com[c]);
  // قناة وحدة بدون معلق: سطر في نفس العمود
  const own = named.length && left.length === 1 ? [...named, ...left] : named, rest = own === named ? left : [];
  const per_ = rest.length === 4 ? 2 : 3, tail = Array.from({ length: Math.ceil(rest.length / per_) }, (_, i) => rest.slice(i * per_, (i + 1) * per_)), R = joint ? Math.max(n, all.length) : own.length + tail.length;
  /** حجم القنوات على عدد السطور، عشان تملا المساحة وما تزحمها */
  const q = k * (R > 4 ? 3.5 / R : R > 3 ? 0.92 : 1.06), gap = (R > 3 ? 4 : R > 2 ? 7 : 10) * k;
  const at = (x: number, y: number, W_: number) => ({ position: 'absolute' as const, start: x * k, top: y * k, width: W_ * k });
  // عرض خانة القناة على أطول اسم فيها، والباقي للمعلق، وخط الأسماء كلها على أطول واحد عشان ما ينقص
  const wide = (list.some(c => { const x = d.raw.channels[c]; return x[0].length > 13 && (!!ownLogo(x[0], x[1]) || !x[1]); }) ? 132 : 104) * q, room = 336 * k - wide - 10 * k - 21 * q, fs = Math.min(14 * q, room / (Math.max(1, ...all.map(t => t.length)) * 0.58));
  const mic = (t: string) => <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 * q, height: 26 * q, maxWidth: room + 21 * q }}><Icon n="mic" s={16 * q} c="#BFE3F2" /><T s={fs} w={600} c="#fff" fit lh={24 * q} style={{ flexShrink: 1 }}>{t}</T></View>;
  const chip = (c: string) => <Chip key={c} x={d.raw.channels[c]} k={q} wide={wide} />;
  const side = (i: 0 | 1) => { const t = T_[i ? m.away : m.home]; return (
    <View key={i} style={[at(i ? 181 : 87, 119, 92), { alignItems: 'center' }]}>
      <Crest3D t={t} s={61 * k} />
      <Name s={(t.ar.length > 18 ? 11.5 : 14) * k} w={700} c="#fff" style={{ marginTop: 3 * k, height: 20 * k, justifyContent: 'center' }}>{t.ar}</Name>
    </View>); };
  const goals = (i: 0 | 1) => <View key={i + 2} style={at(i ? 188 : 98, 203, 74)}><T num s={52 * k} lh={57 * k} c="#fff" mid style={{ opacity: lost(i) ? 0.5 : 1 }}>{m.score![i]}</T></View>;
  const a = ((m.c.h % 12) + m.c.m / 60) * 30, y = CY - 0.735 * RW;
  return (
    <View style={{ width: w, height: (w * 4) / 3, overflow: 'hidden', backgroundColor: '#185672' }}>
      <Image source={BG} style={StyleSheet.absoluteFill} contentFit="cover" />
      <Fill viewBox="0 0 360 480"><Defs><SLG id="rd" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#FF7460" /><Stop offset="0.5" stopColor="#E0402C" /><Stop offset="1" stopColor="#A81D0D" /></SLG></Defs>
        {[11, 8.6, 6.4].map(v => <Rect key={v} x={CX - v / 2 - 1.2} y={y - 10 - v / 3} width={v + 2.4} height={20 + v / 1.5} rx={v / 2} fill="#FF4A30" opacity={0.12} transform={`rotate(${a} ${CX} ${CY})`} />)}
        <Rect x={CX - 2.7} y={y - 10} width={5.4} height={20} rx={1.2} fill="url(#rd)" transform={`rotate(${a} ${CX} ${CY})`} />
      </Fill>
      <View style={{ alignItems: 'center', paddingTop: 9 * k, paddingHorizontal: 16 * k, gap: 1 * k }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 * k }}><Image source={require('../assets/icon.png')} style={{ width: 26 * k, height: 26 * k, borderRadius: 7 * k }} /><T s={17 * k} w={700} c="#fff" lh={27 * k}>جدول المباريات</T></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 * k, maxWidth: '100%' }}><LeagueLogo raw={d.raw} id={m.league} s={0.68 * k} /><T s={(d.raw.leagues[m.league].ar.length > 24 ? 11.5 : 12.5) * k} w={500} c={ICE} lh={19 * k} fit style={{ flexShrink: 1 }}>{`${d.raw.leagues[m.league].ar}  ·  ${longDay(m.c.d)}`}</T></View>
      </View>
      {side(0)}{side(1)}
      {sh ? <>{goals(0)}{goals(1)}
        <View style={[at(150, 203, 60), { height: 57 * k, alignItems: 'center', justifyContent: 'center' }]}>{s === 'live' ? <Status s={s} label={word(m, s)} size={9.5 * k} /> : <T s={(m.pens ? 9 : 10.5) * k} w={600} c={ICE} mid lh={14 * k}>{m.pens ? 'ركلات\nالترجيح' : word(m, s)}</T>}{m.pens && s === 'ft' ? <Score v={m.pens} s={13 * k} c="#fff" /> : null}</View></>
        : <View style={at(80, 203, 200)}><T num s={44 * k} lh={48 * k} c="#fff" mid>{hm(m.c)}</T><T s={9.8 * k} w={600} c={ICE} mid lh={15 * k}>{s === 'up' ? `${per(m.c)} ${tzName()}` : word(m, s)}</T></View>}
      <View style={[at(10, 345, 340), { height: 106 * k, alignItems: 'center', justifyContent: 'center', gap }]}>
        {joint ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
          {n > 0 && <View style={{ gap }}>{list.map(chip)}</View>}
          {R > 1 && n > 0 && <View style={{ width: 1.5 * k, alignSelf: 'stretch', borderRadius: k, backgroundColor: '#ffffff40' }} />}
          <View>{all.map(mic)}</View>
        </View> : <>
          {own.length > 0 && <View style={{ gap }}>{own.map(c => <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>{chip(c)}{com[c] ? mic(com[c]) : null}</View>)}</View>}
          {tail.map((r, i) => <View key={i} style={{ flexDirection: 'row', gap: 7 * k }}>{r.map(c => <Chip key={c} x={d.raw.channels[c]} k={r.length > 2 ? Math.min(q, k) : q} />)}</View>)}
          {!n && s === 'up' ? <T s={12.5 * k} w={500} c={ICE} mid>لم تُعلن القناة الناقلة</T> : null}
        </>}
      </View>
      <View style={[at(10, 456, 340), { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 14 * k }]}>
        {m.v ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 * k, maxWidth: 215 * k }}><Icon n="pin" s={13 * k} c="#BFE3F2" /><T s={10.5 * k} w={500} c="#DDF0F8" fit lh={17 * k} style={{ flexShrink: 1 }}>{m.v}</T></View> : null}
        <T s={10.5 * k} w={500} c="#ffffffbf" lh={17 * k} style={{ writingDirection: 'ltr' }}>el3azy.com/jadwal</T>
      </View>
    </View>
  );
}
/** البطاقة تنرسم بهالعرض (نقاط) والمعاينة نسخة مصغرة منها، فالصورة تطلع 2160×2880 بخطوطها وشعاراتها الأصلية مب مكبرة */
const BIG = 720;
export function ShareView({ m, d }: { m: Match; d: Day }) {
  const ref = useRef<ComponentRef<typeof View>>(null), { height, width } = useWindowDimensions(), [err, setErr] = useState(''), w = Math.min(360, width - 40, (height - 250) * 0.75);
  const go = async () => {
    try {
      // المقاس هني بالنقاط، والجهاز يضربه في كثافة الشاشة: الناتج 2160×2880
      const r = PixelRatio.get(), uri = await captureRef(ref, { format: 'png', quality: 1, width: 2160 / r, height: 2880 / r });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'شارك المباراة' });
    } catch { setErr('تعذّرت المشاركة. أعد المحاولة.'); }
  };
  return (
    <View style={{ alignItems: 'center' }}>
      <T s={18} w={700} style={{ marginBottom: 14 }}>شارك المباراة</T>
      <View style={{ borderRadius: 22, overflow: 'hidden', boxShadow: '0 14px 30px #0b34483d' }}>
        <View style={{ width: w, height: (w * 4) / 3 }}><View style={{ position: 'absolute', left: (w - BIG) / 2, top: ((w - BIG) * 2) / 3, transform: [{ scale: w / BIG }] }}><View ref={ref} collapsable={false}><ShareCard m={m} d={d} w={BIG} /></View></View></View>
      </View>
      <Btn label="مشاركة" icon="share" onPress={go} style={{ alignSelf: 'stretch', marginTop: 16 }} />
      {!!err && <T s={13} mid style={{ marginTop: 8 }}>{err}</T>}
    </View>
  );
}
