import { Image } from 'expo-image';
import { requireOptionalNativeModule } from 'expo';
import * as Sharing from 'expo-sharing';
import React, { ComponentRef, useRef, useState } from 'react';
import { PixelRatio, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Defs, LinearGradient as SLG, Rect, Stop } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { useApp } from './app-context';
import { Day, Match, rows, scorers, shown, st, State, word } from './model';
import { postText } from './post';
import { fullDay, hm, per, tzName } from './time';
import { Btn, Chip, Crest3D, Fill, Icon, LeagueLogo, Name, Score, Status, T } from './ui';

const BG = require('../assets/watch/card.jpg'), ICE = '#CDEBF7';
/** نصف قطر الساعة ومركزها في البطاقة (عرضها 360)، نفس أرقام tools/bake_card.py */
const RW = 140, CX = 180, CY = 248;
/** كل القنوات بنفس المقاس: عرض المستطيل وارتفاع السطر */
const CW = 130, ROW = 33;

/** الهدافين تحت الساعة: سطر لكل لاعب، وG المكان اللي ياخذونه فوق الملعب والقنوات */
const wide = (n: string) => [...n].reduce((x, c) => x + (/[سشصضطظ]/.test(c) ? 1.05 : /[اأإآلدذرزو ()]/.test(c) ? 0.4 : 0.65), 0);
const GROW = 20, TOP = 408;
const goalsOf = (m: Match, s: State) => { const gl = scorers(m, s), G = gl ? Math.max(gl[0].length, gl[1].length) * GROW + 12 : 0; return { gl, G }; };
/** ارتفاع البطاقة على عدد السطور (عرضها 360): من 3:4 عقب المباراة لين 9:16 */
export const cardH = (m: Match, d: Day, now: number) => { const s = st(m, d.raw.built, now), { R } = rows(m, d, s); const { G } = goalsOf(m, s); return Math.min(640 + G, Math.max(480, 440 + G + R * ROW + 44)); };

/** النتيجة أو الوقت في الميناء، علامة حمرا على وقت المباراة، وتحت الساعة الملعب ثم القنوات والمعلقين */
export function ShareCard({ m, d, w }: { m: Match; d: Day; w: number }) {
  const { now } = useApp(), k = w / 360, s = st(m, d.raw.built, now), sh = shown(m, s), T_ = d.raw.teams, H = cardH(m, d, now), lg = d.raw.leagues[m.league];
  const W = s === 'ft' ? m.pens ?? m.score : null, lost = (i: 0 | 1) => !!W && W[i] < W[1 - i];
  const { n, list, com, all, joint, own, tail, R } = rows(m, d, s), { gl, G } = goalsOf(m, s), pitch = Math.min(ROW, (H - 440 - G - 40) / Math.max(1, R)), gap = (pitch - 27) * k;
  const at = (x: number, y: number, W_: number) => ({ position: 'absolute' as const, start: x * k, top: y * k, width: W_ * k });
  // خط الأسماء كلها على أطول واحد عشان ما ينقص منها شي
  const room = 332 - CW - 10 - 21, fs = Math.min(13.5, room / (Math.max(1, ...all.map(t => t.length)) * 0.58));
  const mic = (t: string) => <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 * k, height: 27 * k, maxWidth: (room + 21) * k }}><Icon n="mic" s={15 * k} c="#BFE3F2" /><T s={fs * k} w={600} c="#fff" fit lh={24 * k} style={{ flexShrink: 1 }}>{t}</T></View>;
  const chip = (c: string) => <Chip key={c} x={d.raw.channels[c]} k={k} wide={CW * k} uni />;
  // الشعار والاسم والوقت كلهم داخل نصف قطر 90، قبل بداية علامات الساعات
  const side = (i: 0 | 1) => { const t = T_[i ? m.away : m.home]; return (
    <View key={i} style={[at(i ? 183 : 107, CY - 65, 70), { alignItems: 'center' }]}>
      <Crest3D t={t} s={46 * k} />
      <Name s={(t.ar.length > 18 ? 10 : 11.5) * k} w={700} c="#fff" style={{ marginTop: 3 * k, height: 17 * k, justifyContent: 'center' }}>{t.ar}</Name>
    </View>); };
  const goals = (i: 0 | 1) => <View key={i + 2} style={at(i ? 190 : 110, CY + 7, 60)}><T num s={42 * k} lh={46 * k} c="#fff" mid style={{ opacity: lost(i) ? 0.5 : 1 }}>{m.score![i]}</T></View>;
  // الهدافين كلهم بنفس الخط، على أطول سطر فيهم
  const long = gl ? Math.max(1, ...gl.flat().map(g => wide(g.n) + g.t.join('').length * 0.6 + g.t.length * 0.75 - 0.6)) : 1, gs = Math.min(12.5, 149 / long);
  const a = ((m.c.h % 12) + m.c.m / 60) * 30, y = CY - 0.735 * RW;
  return (
    <View style={{ width: w, height: H * k, overflow: 'hidden', backgroundColor: '#185672' }}>
      <Image source={BG} style={{ position: 'absolute', top: 0, left: 0, width: w, height: 640 * k }} contentFit="fill" />
      <View style={{ position: 'absolute', top: 0, left: 0, width: w, height: 480 * k }}><Fill viewBox="0 0 360 480"><Defs><SLG id="rd" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#FF7460" /><Stop offset="0.5" stopColor="#E0402C" /><Stop offset="1" stopColor="#A81D0D" /></SLG></Defs>
        {[11, 8.6, 6.4].map(v => <Rect key={v} x={CX - v / 2 - 1.2} y={y - 10 - v / 3} width={v + 2.4} height={20 + v / 1.5} rx={v / 2} fill="#FF4A30" opacity={0.12} transform={`rotate(${a} ${CX} ${CY})`} />)}
        <Rect x={CX - 2.7} y={y - 10} width={5.4} height={20} rx={1.2} fill="url(#rd)" transform={`rotate(${a} ${CX} ${CY})`} />
      </Fill></View>
      <View style={{ alignItems: 'center', paddingTop: 12 * k, paddingHorizontal: 16 * k }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 * k }}><Image source={require('../assets/icon.png')} style={{ width: 26 * k, height: 26 * k, borderRadius: 7 * k }} /><T s={17 * k} w={700} c="#fff" lh={27 * k}>جدول المباريات</T></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k, maxWidth: '100%', marginTop: 7 * k }}><LeagueLogo raw={d.raw} id={m.league} s={0.72 * k} /><T s={13.5 * k} w={600} c="#fff" lh={20 * k} fit style={{ flexShrink: 1 }}>{lg.ar}</T></View>
        <T s={11.5 * k} w={500} c={ICE} lh={18 * k} mid>{fullDay(m.c.d)}</T>
      </View>
      {side(0)}{side(1)}
      {sh ? <>{goals(0)}{goals(1)}
        <View style={[at(154, CY + 7, 52), { height: 46 * k, alignItems: 'center', justifyContent: 'center' }]}>{s === 'live' ? <Status s={s} label={word(m, s)} size={8.5 * k} /> : <T s={(m.pens ? 8.5 : 9.5) * k} w={600} c={ICE} mid lh={13 * k}>{m.pens ? 'ركلات\nالترجيح' : word(m, s)}</T>}{m.pens && s === 'ft' ? <Score v={m.pens} s={12 * k} c="#fff" /> : null}</View></>
        : <View style={at(100, CY + 7, 160)}><T num s={36 * k} lh={40 * k} c="#fff" mid>{hm(m.c)}</T><T s={8.8 * k} w={600} c={ICE} mid lh={14 * k}>{s === 'up' ? `${per(m.c)} ${tzName()}` : word(m, s)}</T></View>}
      {gl && <View style={[at(14, TOP, 332), { flexDirection: 'row' }]}>{gl.map((x, i) => (
        <View key={i} style={[{ flex: 1, minWidth: 0, paddingStart: (i ? 9 : 0) * k, paddingEnd: (i ? 0 : 9) * k }, i ? { borderStartWidth: 1.2 * k, borderColor: '#ffffff40' } : null]}>{x.map((g, j) => (
          <View key={j} style={{ height: GROW * k, flexDirection: 'row', alignItems: 'center', justifyContent: i ? 'flex-start' : 'flex-end', gap: 5 * k }}>
            <T s={gs * k} w={600} c="#fff" lh={GROW * k} fit style={{ flexShrink: 1 }}>{g.n}</T><T num n={1} s={gs * k} c="#9FD6EC" lh={GROW * k} style={{ flexShrink: 0 }}>{g.t.map(t => `\u200e${t}'\u200e`).join('\u200f · \u200f')}</T>
          </View>))}</View>))}</View>}
      {m.v ? <View style={[at(14, 410 + G, 332), { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 * k }]}><Icon n="pin" s={14 * k} c="#BFE3F2" /><T s={12 * k} w={500} c="#DDF0F8" fit lh={19 * k} style={{ flexShrink: 1 }}>{m.v}</T></View> : null}
      <View style={[at(14, 440 + G, 332), { alignItems: 'center', gap }]}>
        {joint ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
          {n > 0 && <View style={{ gap }}>{list.map(chip)}</View>}
          {R > 1 && n > 0 && <View style={{ width: 1.5 * k, alignSelf: 'stretch', borderRadius: k, backgroundColor: '#ffffff40' }} />}
          <View>{all.map(mic)}</View>
        </View> : <>
          <View style={{ gap }}>{own.map(c => <View key={c} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>{chip(c)}{com[c] ? mic(com[c]) : null}</View>)}
          {tail.map((r, i) => <View key={i} style={{ flexDirection: 'row', gap: 8 * k }}>{r.map(chip)}</View>)}</View>
          {!n && s === 'up' ? <T s={12.5 * k} w={500} c={ICE} mid lh={27 * k}>لم تُعلن القناة الناقلة</T> : null}
        </>}
      </View>
      <View style={[at(14, H - 30, 332), { alignItems: 'center' }]}><T s={10.5 * k} w={500} c="#ffffffbf" lh={17 * k} style={{ writingDirection: 'ltr' }}>el3azy.com/jadwal</T></View>
    </View>
  );
}
/** modules/match-share: الصورة لكل التطبيقات، ومعها كلام جاهز في X */
export const NATIVE = requireOptionalNativeModule<{ share(url: string, text: string, title: string): Promise<void>; /** من 1.0.4 */ shareAll?(urls: string[]): Promise<void> }>('MatchShare');
/** البطاقة تنرسم بهالعرض (نقاط) والمعاينة نسخة مصغرة منها، فالصورة تطلع بعرض 2160 بخطوطها وشعاراتها الأصلية مب مكبرة */
const BIG = 720;
export function ShareView({ m, d }: { m: Match; d: Day }) {
  const ref = useRef<ComponentRef<typeof View>>(null), { height, width } = useWindowDimensions(), { now } = useApp(), [err, setErr] = useState(''), H = cardH(m, d, now), w = Math.min(360, width - 40, ((height - 250) * 360) / H), h = (w * H) / 360, bh = (BIG * H) / 360;
  const go = async () => {
    try {
      // المقاس هني بالنقاط، والجهاز يضربه في كثافة الشاشة: الناتج عرضه 2160
      const r = PixelRatio.get(), uri = await captureRef(ref, { format: 'png', quality: 1, width: 2160 / r, height: (6 * H) / r });
      const text = postText(m, d, now);
      if (NATIVE) return void (await NATIVE.share(uri.startsWith('file:') ? uri : 'file://' + uri, text, text.split('\n')[0]));
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'شارك المباراة' });
    } catch { setErr('تعذّرت المشاركة. أعد المحاولة.'); }
  };
  return (
    <View style={{ alignItems: 'center' }}>
      <T s={18} w={700} style={{ marginBottom: 14 }}>شارك المباراة</T>
      <View style={{ borderRadius: 22, overflow: 'hidden', boxShadow: '0 14px 30px #0b34483d' }}>
        <View style={{ width: w, height: h }}><View style={{ position: 'absolute', left: (w - BIG) / 2, top: (h - bh) / 2, transform: [{ scale: w / BIG }] }}><View ref={ref} collapsable={false}><ShareCard m={m} d={d} w={BIG} /></View></View></View>
      </View>
      <Btn label="مشاركة" icon="share" onPress={go} style={{ alignSelf: 'stretch', marginTop: 16 }} />
      {!!err && <T s={13} mid style={{ marginTop: 8 }}>{err}</T>}
    </View>
  );
}
