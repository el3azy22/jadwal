import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import React, { ComponentRef, useRef, useState } from 'react';
import { PixelRatio, useWindowDimensions, View } from 'react-native';
import { Defs, LinearGradient as SLG, RadialGradient, Rect, Stop } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { useApp } from './app-context';
import { C } from './config';
import { chs, Day, Match, shown, st, word } from './model';
import { hm, longDay, per, tzName } from './time';
import { Btn, Chip, Chips, Fill, Icon, LeagueTag, Name, Score, Status, T, TeamCrest } from './ui';

/** بطاقة 4:5 لإكس وإنستغرام والواتساب: كل فريق وتحته رقمه، والفايز رقمه أوضح */
export function ShareCard({ m, d, w }: { m: Match; d: Day; w: number }) {
  const { now } = useApp(), k = w / 360, s = st(m, d.raw.built, now), sh = shown(m, s), T_ = d.raw.teams, coms = [...new Set([...chs(m, d.raw).map(c => m.com?.[c]), ...(m.cm ?? [])].filter(Boolean))];
  const W = s === 'ft' ? m.pens ?? m.score : null, lost = (i: 0 | 1) => !!W && W[i] < W[1 - i];
  // قناتين ومعلقهن مب واحد: كل معلق جنب قناته. وإذا ما نعرف منو على أي قناة: الأسماء في سطر والملعب في سطر
  const list = chs(m, d.raw).filter(c => c !== 'na'), own = list.length === 2 && coms.length > 0 && !m.cm?.length && m.com?.[list[0]] !== m.com?.[list[1]], many = own || coms.length > 1;
  const info = [m.v && ['pin', m.v], !own && coms.length > 0 && ['mic', coms.slice(0, 2).join('، ')]].filter(Boolean) as ['pin' | 'mic', string][];
  const mic = (n: 'pin' | 'mic', t: string) => <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 * k, flexShrink: 1 }}><Icon n={n} s={15 * k} c="#CFE8F3" /><T s={12.5 * k} w={500} c="#fff" fit style={{ flexShrink: 1 }}>{t}</T></View>;
  const side = (t: string) => <View style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 8 * k }}><TeamCrest t={T_[t]} s={(many ? 90 : 106) * k} /><Name s={20 * k} w={700} c="#fff">{T_[t].ar}</Name></View>;
  const goals = (i: 0 | 1) => <T num s={96 * k} lh={106 * k} c="#fff" mid style={{ flex: 1, opacity: lost(i) ? 0.45 : 1 }}>{m.score![i]}</T>;
  return (
    <View style={{ width: w, height: w * 1.25, overflow: 'hidden', backgroundColor: '#185672' }}>
      <Fill viewBox="0 0 360 450"><Defs>
        <SLG id="sb" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#1B6484" /><Stop offset="0.5" stopColor="#1D6787" /><Stop offset="1" stopColor="#0A3448" /></SLG>
        <RadialGradient id="sg" gradientUnits="userSpaceOnUse" cx={0} cy={0} r={1} gradientTransform="translate(180 165) scale(250 190)"><Stop offset="0" stopColor="#8FCCE4" stopOpacity={0.85} /><Stop offset="1" stopColor="#7DBFDB" stopOpacity={0} /></RadialGradient>
      </Defs><Rect width={360} height={450} fill="url(#sb)" /><Rect width={360} height={450} fill="url(#sg)" />
      </Fill>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 * k, height: 52 * k, backgroundColor: '#E3F1F8' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 * k }}><Image source={require('../assets/icon.png')} style={{ width: 36 * k, height: 36 * k, borderRadius: 9 * k }} /><T s={18 * k} w={700}>جدول المباريات</T></View>
        <T s={13 * k} w={500} c={C.soft}>{longDay(m.c.d)}</T>
      </View>
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 18 * k }}>
        <View style={{ marginBottom: 10 * k }}><LeagueTag raw={d.raw} id={m.league} c="#fff" s={15.5 * k} mid /></View>
        <View style={{ flexDirection: 'row', gap: 20 * k }}>{side(m.home)}{side(m.away)}</View>
        {sh ? <View style={{ flexDirection: 'row', gap: 20 * k, alignItems: 'center' }}>{goals(0)}
          <View style={{ position: 'absolute', start: 0, end: 0, alignItems: 'center' }}>{s === 'live' ? <Status s={s} label={word(m, s)} size={14 * k} /> : <T s={14 * k} w={600} c="#CFE8F3" mid>{m.pens ? 'ركلات\nالترجيح' : word(m, s)}</T>}{m.pens && s === 'ft' ? <Score v={m.pens} s={20 * k} c="#fff" /> : null}</View>
          {goals(1)}</View>
          : <View style={{ alignItems: 'center', marginTop: 2 * k }}><T num s={74 * k} lh={80 * k} c="#fff" mid>{hm(m.c)}</T><T s={15 * k} w={600} c="#CFE8F3" mid>{s === 'up' ? `${per(m.c)} ${tzName()}` : word(m, s)}</T></View>}
        {own ? <View style={{ alignSelf: 'center', alignItems: 'flex-start', gap: 4 * k, marginTop: (sh ? 0 : 5) * k, maxWidth: '100%' }}>{list.map(c => <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: 9 * k, maxWidth: '100%' }}><Chip x={d.raw.channels[c]} />{!!m.com?.[c] && mic('mic', m.com[c])}</View>)}</View>
          : list.length > 0 && <View style={{ marginTop: (sh ? 0 : 7) * k }}><Chips m={m} raw={d.raw} mid /></View>}
        {info.length > 0 && <View style={{ flexDirection: many ? 'column' : 'row', justifyContent: 'center', alignItems: 'center', gap: (many ? 3 : 16) * k, marginTop: (many ? 5 : 9) * k }}>{(many ? [...info].reverse() : info).map(([n, t]) => mic(n, t))}</View>}
      </View>
      <View style={{ height: 34 * k, justifyContent: 'center' }}><T s={13.5 * k} w={500} c="#ffffffbf" mid style={{ writingDirection: 'ltr' }}>el3azy.com/jadwal</T></View>
    </View>
  );
}
export function ShareView({ m, d }: { m: Match; d: Day }) {
  const ref = useRef<ComponentRef<typeof View>>(null), { height, width } = useWindowDimensions(), [err, setErr] = useState(''), w = Math.min(360, width - 40, (height - 250) * 0.8);
  const go = async () => {
    try {
      // المقاس هني بالنقاط، والجهاز يضربه في كثافة الشاشة: الناتج 1080×1350
      const r = PixelRatio.get(), uri = await captureRef(ref, { format: 'png', quality: 1, width: 1080 / r, height: 1350 / r });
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
