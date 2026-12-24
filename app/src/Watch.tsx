import { Image } from 'expo-image';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop, Circle } from 'react-native-svg';
import { C } from './config';
import { Day, Match, shown, st, until, word } from './model';
import { cnt, hm, loc, per } from './time';
import { Score, Status, T, TeamCrest } from './ui';

const BASEIMG = require('../assets/watch/base.webp'), HAND = require('../assets/watch/hand.webp');
const MARKS = [require('../assets/watch/m0.webp'), require('../assets/watch/m1.webp'), require('../assets/watch/m2.webp'), require('../assets/watch/m3.webp'), require('../assets/watch/m4.webp'), require('../assets/watch/m5.webp'),
  require('../assets/watch/m6.webp'), require('../assets/watch/m7.webp'), require('../assets/watch/m8.webp'), require('../assets/watch/m9.webp'), require('../assets/watch/m10.webp'), require('../assets/watch/m11.webp')];
const nat = Platform.OS !== 'web';

/** زاوية تتحرك من أقصر طريق */
function useAngle(deg: number, duration: number) {
  const v = useRef(new Animated.Value(deg)).current, at = useRef(deg);
  useEffect(() => {
    at.current += ((((deg - at.current) % 360) + 540) % 360) - 180;
    Animated.timing(v, { toValue: at.current, duration, easing: Easing.bezier(0.3, 1.2, 0.4, 1), useNativeDriver: nat }).start();
  }, [deg, duration, v]);
  return v.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] });
}
const Pair = ({ d, m, s, gap }: { d: Day; m: Match; s: number; gap: number }) => (
  <View style={{ flexDirection: 'row', gap, justifyContent: 'center', direction: 'rtl' }}><TeamCrest t={d.raw.teams[m.home]} s={s} /><TeamCrest t={d.raw.teams[m.away]} s={s} /></View>
);

/** إزاحة وقت الساعة i عن منتصف شعاراتها: يتم داخل علامات الدقايق (تبدأ عند 40.5% من المركز) وما يلمس شعارات الساعة 6 (نفس place في الصفحة) */
function shift(i: number, k: number, tw: number, th: number, nh: number, q: number, six: boolean) {
  if (i % 6 === 0 || !tw) return k * 2.4 * q;
  const x = (i * 30 * Math.PI) / 180, side = i < 6 ? 1 : -1, hw = tw / q / 2, r = th / q / 2, cx = Math.abs(32.9 * Math.sin(x)), b = nh / q / 2 - 32.9 * Math.cos(x);
  const y = Math.max(Math.abs(b), Math.abs(b - 2 * r)) - r;
  let X = Math.min(cx + k * side * 2.4, r + Math.sqrt((40.2 - r) ** 2 - y * y) - hw);
  if ((i === 5 || i === 7) && six) X = Math.max(X, 7.2 + hw);
  return (X - cx) * side * q;
}

/** الساعة: نفس صور الصفحة ومقاساتها، w عرض الميناء */
export function Watch({ d, md = d, m, w, now, onHub, onHour, step }: { d: Day; /** يوم المباراة اللي في النص، لو كانت من الغد */ md?: Day; m: Match; w: number; now: number; onHub: () => void; onHour: (h: number) => void; step: (n: number) => void }) {
  const q = w / 100, c = loc(now), h = m.c.h % 12, s = st(m, md.raw.built, now), sh = shown(m, s), here = md === d;
  const hand = useAngle(((c.h % 12) + c.m / 60) * 30, 900), arc = useAngle(h * 30, 600);
  const sec = useRef(new Animated.Value(0)).current, off = useMemo(() => ((Date.now() / 1000) % 60) * 6, []), [calm, setCalm] = useState(false), [tw, setTw] = useState<Record<number, number>>({});
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setCalm).catch(() => {});
    const l = Animated.loop(Animated.timing(sec, { toValue: 1, duration: 60000, easing: Easing.linear, useNativeDriver: nat }));
    l.start();
    return () => l.stop();
  }, [sec]);
  const go = useRef(step); go.current = step;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderRelease: (_, g) => { if (Math.abs(g.dx) > 45) go.current(g.dx > 0 ? 1 : -1); },
  })).current;
  const full = { position: 'absolute' as const, width: w * 1.2, height: (w * 1.2 * 1815) / 1320, left: -w * 0.1, top: -w * 0.325 };
  const r = 41.7 * q * 0.986, a = (13 * Math.PI) / 180, R = 41.7 * q;
  const big = 11 * q, node = 7.7 * q, tf = Math.max(11, 3.35 * q), tl = Math.max(12, 4.2 * q);
  return (
    <View {...pan.panHandlers} style={{ width: w, height: w, marginTop: w * 0.15, marginBottom: w * 0.107, alignSelf: 'center', direction: 'ltr' }}>
      <Image source={BASEIMG} style={full} pointerEvents="none" />
      {MARKS.map((src, i) => (d.H[i].length ? null : <Image key={i} source={src} style={full} pointerEvents="none" />))}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: here ? 1 : 0, transform: [{ rotate: arc }] }]}>
        <Svg width={w} height={w}><Path d={`M${w / 2 - r * Math.sin(a)} ${w / 2 - r * Math.cos(a)}A${r} ${r} 0 0 1 ${w / 2 + r * Math.sin(a)} ${w / 2 - r * Math.cos(a)}`} stroke="#EAF8FF" strokeWidth={R * 0.027} fill="none" /></Svg>
      </Animated.View>
      {!calm && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ rotate: sec.interpolate({ inputRange: [0, 1], outputRange: [`${off}deg`, `${off + 360}deg`] }) }] }]}>
          <Svg width={w} height={w}><Defs><LinearGradient id="sec" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={C.arc} /><Stop offset="1" stopColor={C.arc} stopOpacity={0} /></LinearGradient></Defs><Rect x={49.8 * q} y={9.6 * q} width={0.4 * q} height={16 * q} fill="url(#sec)" /></Svg>
        </Animated.View>
      )}
      {[1, 0].map(k => (
        <Animated.View key={k} pointerEvents="none" style={{ position: 'absolute', width: w, height: w, left: k ? 0.5 * q : 0, top: k ? q : 0, opacity: k ? 0.35 : 1, transform: [{ rotate: hand }] }}>
          <Image source={HAND} tintColor={k ? '#0b2c3d' : undefined} style={{ position: 'absolute', left: 47.5 * q, top: 5.65 * q, width: 5 * q, height: (5 * q * 387) / 90 }} />
        </Animated.View>
      ))}
      <Pressable onPress={onHub} accessibilityRole="button" accessibilityLabel="تفاصيل المباراة المختارة" style={{ position: 'absolute', left: 27.4 * q, top: 27.4 * q, width: 45.2 * q, height: 45.2 * q, borderRadius: w, alignItems: 'center', justifyContent: 'center', gap: q, direction: 'rtl' }}>
        <Pair d={md} m={m} s={14.4 * q} gap={2.4 * q} />
        {sh ? <Score v={m.score!} s={big} c={C.dial} /> : <T num s={big} c={C.dial} lh={big * 1.2} mid>{hm(m.c)}</T>}
        <Status s={s} label={sh || s !== 'up' ? word(m, s) : until(m, now) || per(m.c)} size={Math.max(11.5, 3.2 * q)} c={C.dial} w={600} />
      </Pressable>
      {d.H.map((g, i) => {
        if (!g.length) return null;
        const x = (i * 30 * Math.PI) / 180, on = here && i === h, live = g.some(z => st(z, d.raw.built, now) === 'live'), nh = Math.max(12.1 * q, 7.7 * q + 14);
        const e = (j: number) => (d.H[(i + j) % 12].length ? 0 : 1);
        const k = g.length < 2 ? 0 : i === 0 || i === 6 ? (e(1) - e(11)) * (i ? -1 : 1) : i < 6 ? 1 : -1;
        const bg = live ? C.red : on ? C.arc : undefined, fg = bg ? '#fff' : C.dial;
        return (
          <Pressable key={i} onPress={() => onHour(i)} hitSlop={5} accessibilityRole="button" accessibilityLabel={`الساعة ${i || 12}: ${cnt(g.length)}`} accessibilityState={{ selected: on }}
            style={{ position: 'absolute', width: 22 * q, height: nh, left: (50 + 32.9 * Math.sin(x) - 11) * q, top: (50 - 32.9 * Math.cos(x)) * q - nh / 2, alignItems: 'center' }}>
            <Pair d={d} m={g[0]} s={node} gap={0.3 * q} />
            <View onLayout={ev => { const v = Math.round(ev.nativeEvent.layout.width * 10) / 10; setTw(o => (o[i] === v ? o : { ...o, [i]: v })); }}
              style={{ position: 'absolute', bottom: w < 300 && ((i === 4 && d.H[5].length) || (i === 8 && d.H[7].length)) ? 0.5 * q : 0, flexDirection: 'row', alignItems: 'center', gap: 0.35 * tf, borderRadius: 99, paddingHorizontal: 0.9 * q, backgroundColor: bg, direction: 'rtl', transform: [{ translateX: shift(i, k, tw[i] ?? 0, tl, nh, q, d.H[6].length > 0) }] }}>
              <T num s={tf} lh={tl} c={fg}>{hm(g[0].c)}</T>
              {g.length > 1 && <View style={{ backgroundColor: bg ? '#fff' : C.arc, borderRadius: 99, paddingHorizontal: 0.36 * tf }}><T num s={tf * 0.86} lh={Math.round(tf * 1.08)} c={bg ?? '#fff'} style={{ writingDirection: 'ltr' }}>{`+${g.length - 1}`}</T></View>}
            </View>
          </Pressable>
        );
      })}
      <View pointerEvents="none" style={{ position: 'absolute', left: 8 * q, top: 8 * q }}>
        <Svg width={84 * q} height={84 * q}><Defs><LinearGradient id="gl" x1="0.1" y1="0.06" x2="0.9" y2="0.94">
          {([[0.18, 0], [0.31, 0.25], [0.4, 0.08], [0.41, 0], [0.62, 0], [0.67, 0.12], [0.72, 0]] as const).map(([o, p]) => <Stop key={o} offset={o} stopColor="#fff" stopOpacity={p} />)}
        </LinearGradient></Defs><Circle cx={42 * q} cy={42 * q} r={42 * q} fill="url(#gl)" /></Svg>
      </View>
    </View>
  );
}
