import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import React, { ComponentRef, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient as SLG, RadialGradient, Rect, Stop } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { useApp } from './app-context';
import { chs, Day, Match, shown, st, word } from './model';
import { hm, longDay, per, tzName } from './time';
import { Btn, Chips, Name, Score, T, TeamCrest } from './ui';

/** بطاقة 9:16 للستوري والواتساب */
export function ShareCard({ m, d, w }: { m: Match; d: Day; w: number }) {
  const { now } = useApp(), k = w / 360, s = st(m, d.raw.built, now), sh = shown(m, s), T_ = d.raw.teams, coms = [...new Set([...chs(m, d.raw).map(c => m.com?.[c]), ...(m.cm ?? [])].filter(Boolean))];
  const side = (t: string) => <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 12 * k }}><TeamCrest t={T_[t]} s={104 * k} /><Name s={21 * k} w={700} c="#fff">{T_[t].ar}</Name></View>;
  return (
    <View style={{ width: w, height: (w * 16) / 9, alignItems: 'center', overflow: 'hidden', paddingHorizontal: 26 * k, paddingTop: 72 * k, backgroundColor: '#185672' }}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 360 640"><Defs>
        <SLG id="sb" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#226E92" /><Stop offset=".5" stopColor="#26769A" /><Stop offset="1" stopColor="#0B3A50" /></SLG>
        <RadialGradient id="sg" gradientUnits="userSpaceOnUse" cx={0} cy={0} r={1} gradientTransform="translate(180 270) scale(300 260)"><Stop offset="0" stopColor="#8FCCE4" stopOpacity={0.85} /><Stop offset="1" stopColor="#7DBFDB" stopOpacity={0} /></RadialGradient>
      </Defs><Rect width={360} height={640} fill="url(#sb)" /><Rect width={360} height={640} fill="url(#sg)" /></Svg>
      <T s={15 * k} c="#DDF0F8" mid>{longDay(m.c.d)}</T><T s={21 * k} w={700} c="#fff" mid fit style={{ alignSelf: 'stretch' }}>{d.raw.leagues[m.league].ar}</T>
      <View style={{ flexDirection: 'row', gap: 14 * k, marginTop: 46 * k, marginBottom: 30 * k }}>{side(m.home)}{side(m.away)}</View>
      {sh ? <Score v={m.score!} s={64 * k} c="#fff" /> : <T num s={64 * k} c="#fff" lh={76 * k} mid>{hm(m.c)}</T>}
      <T s={15 * k} c="#fff" mid>{s === 'up' ? `${per(m.c)} ${tzName()}` : word(m, s)}</T>
      <View style={{ marginTop: 20 * k, alignSelf: 'stretch' }}><Chips m={m} raw={d.raw} mid dim="#ffffffd0" /></View>
      {coms.length > 0 && <T s={14 * k} w={500} c="#fff" mid style={{ marginTop: 14 * k }}>{`المعلق: ${coms.slice(0, 2).join('، ')}`}</T>}
      <View style={{ position: 'absolute', bottom: 40 * k, flexDirection: 'row', alignItems: 'center', gap: 10 * k }}><Image source={require('../assets/icon.png')} style={{ width: 38 * k, height: 38 * k, borderRadius: 9 * k }} /><T s={17 * k} w={700} c="#fff">جدول المباريات</T></View>
    </View>
  );
}
export function ShareView({ m, d }: { m: Match; d: Day }) {
  const ref = useRef<ComponentRef<typeof View>>(null), { height } = useWindowDimensions(), [err, setErr] = useState(''), w = Math.min(300, (height - 250) * 9 / 16);
  const go = async () => {
    try {
      const uri = await captureRef(ref, { format: 'png', quality: 1, width: 1080, height: 1920 });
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
