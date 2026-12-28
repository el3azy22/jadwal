import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React, { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, Modal, Platform, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextStyle, useWindowDimensions, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Rect, Stop, SvgProps } from 'react-native-svg';
import { BAR, BASE, C, CRESTS } from './config';
import { Channel, chs, Fit, Match, Raw, State, Team } from './model';

const web = Platform.OS === 'web';
const FW = { 400: 'Alexandria_400Regular', 500: 'Alexandria_500Medium', 600: 'Alexandria_600SemiBold', 700: 'Alexandria_700Bold' } as const;
/** معاينة المتصفح فقط: الاتجاه من اليمين (على الجهاز يجي من إعداد forcesRTL) */
export const Dir = ({ children }: { children: ReactNode }) => (web ? <View {...({ dir: 'rtl', lang: 'ar' } as object)} style={{ flex: 1 }}>{children}</View> : <>{children}</>);
/** بداية السطر (يمين بالعربي) على كل المنصات */
export const START = { textAlign: (web ? 'right' : 'left') as TextStyle['textAlign'], writingDirection: 'rtl' as const };
export const END = { textAlign: (web ? 'left' : 'right') as TextStyle['textAlign'] };
type TP = { s?: number; w?: keyof typeof FW; c?: string; lh?: number; num?: boolean; mid?: boolean; style?: StyleProp<TextStyle>; children?: ReactNode; n?: number; fit?: boolean };
export function T({ s = 14, w = 400, c = C.ink, lh, num, mid, style, children, n, fit }: TP) {
  return (
    <Text numberOfLines={n ?? (fit ? 1 : undefined)} adjustsFontSizeToFit={fit} minimumFontScale={0.6} maxFontSizeMultiplier={1.12}
      style={[START, { fontFamily: num ? 'PlayfairDisplay_600SemiBold' : FW[w], fontSize: s, color: c, lineHeight: lh ?? Math.round(s * (num ? 1.3 : 1.55)) },
        !num && { paddingBottom: Math.round(s * 0.3), marginBottom: -Math.round(s * 0.3) }, num && { fontVariant: ['lining-nums', 'tabular-nums'] }, mid && { textAlign: 'center' }, style]}>{children}</Text>
  );
}
/** اسم الفريق سطر واحد دائماً: لو المساحة ما تكفي يصغر الخط */
let ctx: CanvasRenderingContext2D | null = null;
export function Name({ children, s = 13.5, w = 600, c, style, al }: { children: string; s?: number; w?: 500 | 600 | 700; c?: string; style?: StyleProp<ViewStyle>; /** بدونه الاسم في الوسط */ al?: 'start' | 'end' }) {
  const [W, setW] = useState(0);
  let size = s;
  if (web && W) {
    ctx ??= document.createElement('canvas').getContext('2d');
    if (ctx) { ctx.font = `${s}px ${FW[w]}`; const m = ctx.measureText(children).width + 1; if (m > W) size = Math.max(Math.min(9, s * 0.6), Math.floor((s * W / m) * 10) / 10); }
  }
  return (
    <View style={[{ alignSelf: 'stretch' }, style]} onLayout={e => setW(e.nativeEvent.layout.width)}>
      <T s={size} w={w} c={c} lh={Math.round(s * 1.45)} mid={!al} fit style={al === 'end' ? END : undefined}>{children}</T>
    </View>
  );
}

export type IconName = 'tv' | 'clock' | 'bell' | 'sliders' | 'right' | 'left' | 'cup' | 'mic' | 'pin' | 'cal' | 'share' | 'search' | 'check' | 'x' | 'star' | 'plus' | 'shield' | 'globe';
const P: Record<IconName, ReactNode> = {
  tv: <><Rect x="3" y="7" width="18" height="12" rx="2.5" /><Path d="M8 3l4 4 4-4" /></>,
  clock: <><Circle cx="12" cy="12" r="9" /><Path d="M12 7v5l3 2" /></>,
  bell: <Path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7zM10 20.500a2.200 2.200 0 0 0 4 0" />,
  sliders: <><Path d="M4 8h9M19 8h1M4 16h1M11 16h9" /><Circle cx="16" cy="8" r="2.500" /><Circle cx="8" cy="16" r="2.500" /></>,
  right: <Path d="M9 5l7 7-7 7" />, left: <Path d="M15 5l-7 7 7 7" />,
  cup: <Path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />,
  mic: <><Rect x="9" y="2.500" width="6" height="11.500" rx="3" /><Path d="M5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M8.500 21h7" /></>,
  pin: <><Ellipse cx="12" cy="8" rx="9" ry="4" /><Path d="M3 8v7c0 2.200 4 4 9 4s9-1.800 9-4V8M7.500 11.500v6.700M16.500 11.500v6.700" /><Ellipse cx="12" cy="8" rx="4" ry="1.500" /></>,
  cal: <><Rect x="4" y="5" width="16" height="15" rx="2.500" /><Path d="M4 10h16M8 3v4M16 3v4M12 12.500v5M9.500 15h5" /></>,
  share: <Path d="M12 15V4M8 7.500L12 3.500l4 4M6 11H5v9h14v-9h-1" />,
  search: <><Circle cx="11" cy="11" r="6.500" /><Path d="M16 16l4.500 4.500" /></>,
  check: <Path d="M5 12.500l4.500 4.500L19 7.500" />, x: <Path d="M6 6l12 12M18 6L6 18" />,
  star: <Path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1.100 5.900-5.300-2.900-5.300 2.900 1.100-5.900L3.500 9.700l5.900-.8z" />,
  plus: <Path d="M12 5v14M5 12h14" />, shield: <Path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" />,
  globe: <><Circle cx="12" cy="12" r="9" /><Path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
};
export const Icon = ({ n, s = 20, c = C.em, w = 2 }: { n: IconName; s?: number; c?: string; w?: number }) => (
  <Svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">{P[n]}</Svg>
);

export const FitCtx = createContext<Fit>({});
/** شعارات بطولات بيضاء تحتاج خلفية غامقة */
export const DarkCtx = createContext<string[]>([]);
const flag = (f: string) => (f === 'GB-ENG' ? '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}' : [...f].map(x => String.fromCodePoint(0x1f1a5 + x.charCodeAt(0))).join(''));
export const letter = (n: string) => n.replace(/^ال/, '')[0] ?? '';
export const hex = (c?: string) => (/^#[0-9a-f]{6}$/i.test(c ?? '') ? c! : C.em);
/** لون الفريق بنفس الدرجة لكل الفرق: الصبغة من شعاره، والقوة والغمق موحدة، عشان ما يصرخ لون جنب لون. وبدون لون أو أبيض وأسود: رمادي مزرق */
export function tone(c?: string) {
  if (!/^#[0-9a-f]{6}$/i.test(c ?? '')) return '#5B7583';
  const [r, g, b] = [1, 3, 5].map(i => parseInt(c!.slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), n = Math.min(r, g, b), k = M - n, l = (M + n) / 2, s = k ? k / (1 - Math.abs(2 * l - 1)) : 0;
  if (k < 0.12) return '#5B7583';
  const h = 60 * (M === r ? ((g - b) / k + 6) % 6 : M === g ? (b - r) / k + 2 : (r - g) / k + 4), warm = h > 20 && h < 70;
  const S = Math.min(s, warm ? 0.8 : 0.7), L = warm ? Math.min(0.54, Math.max(0.48, l)) : Math.min(0.46, Math.max(0.36, l)), a = S * Math.min(L, 1 - L);
  return '#' + [0, 8, 4].map(i => { const q = (i + h / 30) % 12; return Math.round(255 * (L - a * Math.max(-1, Math.min(q - 3, 9 - q, 1)))).toString(16).padStart(2, '0'); }).join('');
}
export const light = (h: string) => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return 0.299 * r + 0.587 * g + 0.114 * b > 165; };
/** صورة من الموقع: لو ما نزلت (الشبكة تقطع لحظة) نعيد بعد ثانية ثم 3 ثم 8…، وأول ما يرجع التطبيق للشاشة. وبينها يطلع البديل */
const AGAIN = [1, 3, 8, 20, 45, 90];
function useImg(id?: string | 0) {
  const [st, set] = useState({ id, n: 0, bad: false }), now = st.id === id ? st : { id, n: 0, bad: false };
  useEffect(() => {
    if (!now.bad) return;
    const again = () => set(o => (o.bad ? { id, n: o.n + 1, bad: false } : o)), sec = AGAIN[now.n], t = sec ? setTimeout(again, sec * 1000) : undefined;
    const sub = AppState.addEventListener('change', v => { if (v === 'active') again(); });
    return () => { clearTimeout(t); sub.remove(); };
  }, [id, now.bad, now.n]);
  return { bad: now.bad, n: now.n, fail: () => set({ id, n: now.n, bad: true }) };
}
/** شعار الفريق على القرص المعدني؛ المنتخب في الاختيار بعلمه؛ وبدون شعار أول حرف */
export function Crest({ s, n, logo, color, f }: { s: number; n: string; logo?: string; color?: string; f?: string }) {
  const fits = useContext(FitCtx), { bad, n: nth, fail } = useImg(logo), k = logo ? fits[logo] : undefined;
  if (f) return (
    <View style={[u.disc, { width: s, height: s }]}><Image source={DISC} style={StyleSheet.absoluteFill} /><Text allowFontScaling={false} style={{ fontSize: s * 0.52, lineHeight: s * 0.72 }}>{flag(f)}</Text></View>
  );
  if (!CRESTS) {
    const bg = hex(color);
    return <View style={[u.disc, { width: s, height: s, borderRadius: s, backgroundColor: bg, borderWidth: s * 0.05, borderColor: '#fff' }]}><T s={s * 0.42} w={700} c={light(bg) ? C.ink : '#fff'} lh={s * 0.7} mid>{letter(n)}</T></View>;
  }
  const box = s * 0.86;
  return (
    <View style={[u.disc, { width: s, height: s }]}>
      <Image source={DISC} style={StyleSheet.absoluteFill} />
      {logo && !bad
        ? <Image key={nth} source={BASE + 'c/' + logo} onError={fail} contentFit="contain" cachePolicy="disk" recyclingKey={logo}
          style={{ width: box, height: box, transform: k ? [{ translateX: (k[1] / 100) * box }, { translateY: (k[2] / 100) * box }, { scale: k[0] }] : [{ scale: 0.72 }] }} />
        : <T s={s * 0.42} w={700} c={C.em} lh={s * 0.7} mid>{letter(n)}</T>}
    </View>
  );
}
/** شعارات ملفها مربع أبيض بدون شفافية: تبقى على القرص */
const SQUARE = ['cm334v5.png', 'esa276f369.png'];
const RIM = Array.from({ length: 12 }, (_, i) => [2.2 * Math.cos((i * Math.PI) / 6), 2.2 * Math.sin((i * Math.PI) / 6)]);
/** شعار بارز لبطاقة المشاركة: حد أبيض وسماكة معدنية من نسخ ملونة لنفس الصورة، وبدون شعار قرص أبيض بأول حرف */
export function Crest3D({ t, s }: { t: Team; s: number }) {
  const { bad, n: nth, fail } = useImg(t.logo), k = s / 82, box = { position: 'absolute' as const, width: s, height: s }, src = BASE + 'c/' + t.logo;
  const lay = (x: number, y: number, c: string) => <Image key={`${x}_${y}_${c}_${nth}`} source={src} tintColor={c} contentFit="contain" cachePolicy="memory-disk" style={[box, { left: x * k, top: y * k }]} />;
  const glow = <Svg width={s * 1.5} height={s * 1.5} viewBox="0 0 100 100" style={{ position: 'absolute', left: -s * 0.25, top: -s * 0.17 }}><Defs><RadialGradient id="cs" cx="0.5" cy="0.5" r="0.5"><Stop offset="0.45" stopColor="#031824" stopOpacity={0.6} /><Stop offset="1" stopColor="#031824" stopOpacity={0} /></RadialGradient></Defs><Circle cx="50" cy="50" r="50" fill="url(#cs)" /></Svg>;
  if (!CRESTS || !t.logo || bad || SQUARE.includes(t.logo)) {
    const bg = CRESTS ? '' : hex(t.color), d = s * 0.92, o = (s - d) / 2, disc = (y: number, c: string) => <View key={y} style={{ position: 'absolute', left: o + y * k, top: o + y * k, width: d, height: d, borderRadius: d, backgroundColor: c }} />;
    return <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>{glow}{[4, 3, 2, 1].map(i => disc(i, '#7F99A6'))}{disc(0, bg ? '#ffffff' : '#F4F9FB')}{!!bg && <View style={{ position: 'absolute', width: d * 0.92, height: d * 0.92, borderRadius: d, backgroundColor: bg }} />}{SQUARE.includes(t.logo ?? '') && CRESTS && !bad ? <Image key={nth} source={src} onError={fail} contentFit="contain" style={{ width: d * 0.68, height: d * 0.68 }} /> : <T s={s * 0.42} w={700} c={!bg ? C.em : light(bg) ? C.ink : '#fff'} lh={s * 0.66} mid>{letter(t.ar)}</T>}</View>;
  }
  return (
    <View style={{ width: s, height: s, direction: 'ltr' }}>
      {glow}
      {[4.4, 3.3, 2.2, 1.1].flatMap(i => [[-2, 0], [2, 0], [0, -2], [0, 2]].map(([a, b]) => lay(i + a, i + b, i > 4 ? '#3E5D6C' : '#8FA6B2')))}
      {RIM.map(([a, b]) => lay(a, b, '#ffffff'))}
      <Image key={`m${nth}`} source={src} onError={fail} contentFit="contain" cachePolicy="memory-disk" style={box} />
    </View>
  );
}
const DISC = require('../assets/watch/disc.webp');
export const TeamCrest = ({ t, s }: { t: Team; s: number }) => <Crest s={s} n={t.ar} logo={t.logo} color={t.color} />;

export function LeagueLogo({ raw, id, s = 1 }: { raw: Raw; id: string; s?: number }) {
  const dark = useContext(DarkCtx), l = raw.leagues[id], { bad, n: nth, fail } = useImg(l.logo), box = u.lg.width * s;
  return <View style={[u.lg, { width: box, height: box, borderRadius: u.lg.borderRadius * s }, CRESTS && !bad && !!l.logo && dark.includes(l.logo) && { backgroundColor: C.deep }]}>{CRESTS && l.logo && !bad ? <Image key={nth} source={`${BASE}c/${l.logo}.png`} onError={fail} style={{ width: 21 * s, height: 21 * s }} contentFit="contain" cachePolicy="disk" /> : <Icon n="cup" s={18 * s} />}</View>;
}
/** البطولة: شعار + اسم */
export const LeagueTag = ({ raw, id, c = C.ink, s = 13.5, mid }: { raw: Raw; id: string; c?: string; s?: number; mid?: boolean }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: mid ? 'center' : 'flex-start', flexShrink: 1 }}>
    <LeagueLogo raw={raw} id={id} />
    <T s={s} w={600} c={c} style={{ flexShrink: 1 }} n={2} lh={Math.round(s * 1.4)}>{raw.leagues[id].ar}</T>
  </View>
);
const SELF = /^bein|^mbca|^shd$|^ons$|^kas$|^adsp$|^dxbs$/;
const RATIO: Record<string, number> = {};
/** شعار القناة بارتفاع ثابت وعرضه على قد الصورة */
export function ChLogo({ id, h, max }: { id: string; h: number; max: number }) {
  const [r, setR] = useState(RATIO[id] ?? 2), w = Math.min(max, h * r), { n: nth, fail } = useImg(id);
  return <Image key={nth} source={`${BASE}c/${id}.png`} onError={fail} cachePolicy="disk" contentFit="contain" style={{ width: w, height: h }} onLoad={e => { RATIO[id] = e.source.width / e.source.height; setR(RATIO[id]); }} />;
}
/** قنوات ما لها شعار في بيانات الصفحة: شعارها محفوظ داخل التطبيق [الصورة، العرض ÷ الارتفاع، ارتفاعه في الشريحة، خلفية غامقة، الاسم المكتوب جنبه] */
type Own = [number, number, number, boolean, string];
const OWN: Record<string, Own> = {
  'TOD': [require('../assets/ch/tod.png'), 288 / 120, 14, true, ''],
  'عُمان الرياضية': [require('../assets/ch/om.png'), 84 / 72, 18, false, 'عُمان الرياضية'],
  'الأردن الرياضية': [require('../assets/ch/jo.png'), 333 / 120, 17, false, 'الأردن'],
  'الرياضية المغربية': [require('../assets/ch/ma.png'), 125 / 120, 18, false, 'الرياضية المغربية'],
  'التلفزيون الجزائري': [require('../assets/ch/dz.png'), 122 / 120, 18, false, 'التلفزيون الجزائري'],
  'الكويت الرياضية': [require('../assets/ch/kw.png'), 1, 18, false, 'الكويت الرياضية'],
  'العراقية الرياضية': [require('../assets/ch/iqs.png'), 197 / 66, 22, false, ''],
  'العراقية العامة': [require('../assets/ch/iqg.png'), 191 / 66, 22, false, ''],
  'العراقية السريانية': [require('../assets/ch/iqy.png'), 197 / 66, 22, false, ''],
  'تلفزيون برايم': [require('../assets/ch/prm.png'), 146 / 72, 18, false, ''],
  'مرايا': [require('../assets/ch/mry.png'), 118 / 72, 17, true, ''],
  'تطبيق مرايا': [require('../assets/ch/mry.png'), 118 / 72, 17, true, ''],
  'تطبيق مرايا 1': [require('../assets/ch/mry.png'), 118 / 72, 17, true, '1'],
  'تطبيق مرايا 2': [require('../assets/ch/mry.png'), 118 / 72, 17, true, '2'],
  'يوتيوب الاتحاد البحريني': [require('../assets/ch/bfa.png'), 46 / 72, 20, false, 'يوتيوب'],
  'تمازيغت': [require('../assets/ch/tmz.png'), 78 / 72, 18, false, 'تمازيغت'],
  'الشارقة الرياضية': [require('../assets/ch/shj.png'), 96 / 96, 22, false, ''],
  'الوطنية 1': [require('../assets/ch/tn1.png'), 65 / 66, 18, false, 'الوطنية 1'],
  'الوطنية 2': [require('../assets/ch/tn2.png'), 66 / 66, 18, false, 'الوطنية 2'],
};
export const ownLogo = (name: string, logo: string | 0): Own | undefined => (CRESTS && !logo ? OWN[name] : undefined);
export const OwnLogo = ({ o, h }: { o: Own; h: number }) => <Image source={o[0]} contentFit="contain" style={{ width: h * o[1], height: h, borderRadius: 3 }} />;
/** نسخ بيضا للشعارات الغامقة: [الصورة، العرض ÷ الارتفاع، الارتفاع]، من tools/light_logos.py */
const LIGHT: Record<string, [number, number, number]> = {
  kas: [require('../assets/ch/kas-light.png'), 160 / 29, 11], shd: [require('../assets/ch/shd-light.png'), 160 / 45, 14], ons: [require('../assets/ch/ons-light.png'), 160 / 76, 18],
  thm: [require('../assets/ch/thm-light.png'), 140 / 160, 15], dz: [require('../assets/ch/dz-light.png'), 122 / 120, 19],
  tn1: [require('../assets/ch/tn1-light.png'), 65 / 66, 18], tn2: [require('../assets/ch/tn2-light.png'), 66 / 66, 18], prm: [require('../assets/ch/prm-light.png'), 146 / 72, 18],
  shj: [require('../assets/ch/shj-light.png'), 1, 22], bfa: [require('../assets/ch/bfa-light.png'), 46 / 72, 20],
};
const OWN_LIGHT: Record<string, string> = { 'التلفزيون الجزائري': 'dz', 'الوطنية 1': 'tn1', 'الوطنية 2': 'tn2', 'تلفزيون برايم': 'prm', 'الشارقة الرياضية': 'shj', 'يوتيوب الاتحاد البحريني': 'bfa' };
/** نسخ غامقة للشعارات المرسومة بالأبيض: [الصورة، العرض ÷ الارتفاع، الارتفاع]، من tools/dark_logos.py */
const DARK: Record<string, [number, number, number]> = {
  adsp: [require('../assets/ch/adsp-dark.png'), 512 / 129, 14], dxbs: [require('../assets/ch/dxbs-dark.png'), 512 / 123, 13.5], mbca: [require('../assets/ch/mbca-dark.png'), 512 / 146, 16], mry: [require('../assets/ch/mry-dark.png'), 118 / 72, 17],
};
/** uni: شريحة موحدة بلون ومقاس واحد لكل القنوات في صور المشاركة، كحلية (dark) أو بيضا مثل قائمة المباريات (white) */
export function Chip({ x, na, dim, k = 1, wide, uni }: { x?: Channel; na?: boolean; dim?: string; k?: number; wide?: number; uni?: 'dark' | 'white' }) {
  if (na || !x) return <T s={12} w={500} c={dim ?? C.soft}>لم تُعلن القناة</T>;
  const logo = CRESTS ? x[1] : 0, own = ownLogo(x[0], x[1]), self = logo && SELF.test(logo), n = /((?:XTRA |الفرنسية |الإنجليزية )?\d)$/.exec(x[0]);
  const lab = own ? own[4] : !self ? x[0] : n ? n[1] : x[0].endsWith('Max') ? 'Max' : '', dark = uni ? uni === 'dark' : own ? own[3] : !!logo && !!x[2];
  const li = !CRESTS || !uni ? undefined : dark ? LIGHT[OWN_LIGHT[x[0]] ?? String(logo)] : DARK[/مرايا/.test(x[0]) ? 'mry' : String(logo)];
  return (
    <View accessible accessibilityLabel={x[0]} style={[u.chip, (k !== 1 || !!wide) && { gap: 5 * k, minHeight: 26 * k, paddingVertical: 3 * k, paddingHorizontal: 8 * k, borderRadius: 8 * k, borderWidth: k, width: wide, justifyContent: 'center' }, uni && { height: 27 * k, paddingVertical: 0 }, dark ? { backgroundColor: C.deep, borderColor: '#ffffff33' } : null]}>
      {li ? <Image source={li[0]} contentFit="contain" style={{ width: li[2] * li[1] * k, height: li[2] * k }} /> : own ? <OwnLogo o={own} h={own[2] * k} /> : logo ? <ChLogo id={logo} h={16 * k} max={54 * k} /> : null}
      {lab ? <T s={12 * k * (uni && wide ? Math.min(1, (wide / k - (own ? 39 : 16)) / 6.3 / lab.length) : 1)} w={self ? 700 : 600} c={dark ? '#fff' : C.ink} lh={17 * k} n={wide ? 1 : undefined} fit={!!wide} style={wide ? { flexShrink: 1 } : undefined}>{lab}</T> : null}
    </View>
  );
}
export const Chips = ({ m, raw, only, dim, mid, start }: { m: Match; raw: Raw; only?: string[]; dim?: string; mid?: boolean; start?: boolean }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, justifyContent: mid ? 'center' : start ? 'flex-start' : 'flex-end', flexShrink: 1 }}>
    {(only ? chs({ ...m, channels: only }, raw) : chs(m, raw)).map(c => <Chip key={c} x={raw.channels[c]} na={c === 'na'} dim={dim} />)}
  </View>
);
export const Score = ({ v, s, c = C.ink }: { v: [number, number]; s: number; c?: string }) => (
  <View style={{ flexDirection: 'row', gap: s * 0.24, justifyContent: 'center' }}><T num s={s} c={c}>{v[0]}</T><T num s={s} c={c} style={{ opacity: 0.4 }}>-</T><T num s={s} c={c}>{v[1]}</T></View>
);
/** النقطة البيضاء النابضة في «مباشر» */
function Dot({ s }: { s: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.timing(a, { toValue: 1, duration: 1300, easing: Easing.out(Easing.ease), useNativeDriver: !web })); l.start(); return () => l.stop(); }, [a]);
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: s, height: s, borderRadius: s, backgroundColor: '#fff', opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 2.1] }) }] }} />
      <View style={{ width: s, height: s, borderRadius: s, backgroundColor: '#fff' }} />
    </View>
  );
}
export function Status({ s, label, size = 12, c = C.soft, w = 500 }: { s: State; label: string; size?: number; c?: string; w?: 500 | 600 }) {
  if (s !== 'live') return <T s={size} w={w} c={c} lh={Math.round(size * 1.5)} mid>{label}</T>;
  return <View style={[u.live, { gap: size * 0.42, paddingHorizontal: size * 0.75 }]}><Dot s={size * 0.42} /><T s={size} w={600} c="#fff" lh={Math.round(size * 1.5)}>{label}</T></View>;
}
export const Moved = ({ label }: { label: string }) => <View style={u.moved}><T s={11.5} w={600} c="#7A3A06" lh={19}>{label}</T></View>;

export function Toggle({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) {
  const a = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.timing(a, { toValue: on ? 1 : 0, duration: 180, useNativeDriver: false }).start(); }, [on, a]);
  return (
    <Pressable onPress={() => set(!on)} hitSlop={10} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label}>
      <Animated.View style={{ width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: a.interpolate({ inputRange: [0, 1], outputRange: ['#C3D0D7', C.em] }) }}>
        <Animated.View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#fff', marginStart: a.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }), boxShadow: '0 1px 3px #0b244055' }} />
      </Animated.View>
    </Pressable>
  );
}
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[u.card, style]}>{children}</View>;
export const Row = ({ children, first, onPress, style, label }: { children: ReactNode; first?: boolean; onPress?: () => void; style?: StyleProp<ViewStyle>; label?: string }) => (
  <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={label}
    style={({ pressed }) => [u.row, !first && { borderTopWidth: 1, borderColor: C.line }, pressed && { backgroundColor: C.press }, style]}>{children}</Pressable>
);
export function Btn({ label, onPress, icon, ghost, style }: { label: string; onPress: () => void; icon?: IconName; ghost?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = ghost ? C.em : '#fff';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [u.btn, ghost && u.ghost, pressed && { opacity: 0.85 }, style]}>
      {!ghost && <LinearGradient colors={BAR} style={StyleSheet.absoluteFill} />}
      {icon && <Icon n={icon} s={19} c={c} />}<T s={15} w={600} c={c}>{label}</T>
    </Pressable>
  );
}
export const Seg = <V extends string | number>({ v, set, opts }: { v: V; set: (v: V) => void; opts: [V, string][] }) => (
  <View style={{ flexDirection: 'row', gap: 8 }}>{opts.map(([k, l]) => (
    <Pressable key={k} onPress={() => set(k)} accessibilityRole="button" accessibilityState={{ selected: v === k }} style={[u.seg, v === k && { backgroundColor: C.em }]}><T s={13} w={600} c={v === k ? '#fff' : C.soft} mid n={1}>{l}</T></Pressable>
  ))}</View>
);

/** رسم يغطي كل خلفية العنصر. على الآيفون نسبة 100% لعنصر absolute تنحسب بدون الـ padding، فالرسم لازم يكون داخل View يغطي العنصر.
 *  وكسور التدرجات لازم تبدأ بصفر (0.5 مب .5)، وإلا يقراها react-native-svg صفر على الجهاز. */
export const Fill = (p: SvgProps) => <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg {...p} width="100%" height="100%" /></View>;

/** صفحة داخلية: رأس أزرق وورقة فاتحة */
export function Page({ title, sub, back, children, foot, bottom = 0 }: { title: string; sub: string; back?: () => void; children: ReactNode; foot?: ReactNode; bottom?: number }) {
  const { top, bottom: safe } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <LinearGradient colors={['#226E92', '#185672']} style={{ paddingTop: top + 18, paddingHorizontal: 18, paddingBottom: 42 }}>
        <View style={u.wide}>
          {back && <Pressable onPress={back} hitSlop={10} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 34 }}><Icon n="right" s={17} c={C.sky} w={2.5} /><T s={14} w={600} c={C.sky}>رجوع</T></Pressable>}
          <T s={24} w={700} c="#fff" lh={42}>{title}</T><T s={13} c={C.sky}>{sub}</T>
        </View>
      </LinearGradient>
      <View style={{ flex: 1, marginTop: -24, backgroundColor: C.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26, overflow: 'hidden' }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingTop: 18, paddingBottom: 28 + (foot ? 0 : bottom) }}><View style={u.wide}>{children}</View></ScrollView>
        {foot && <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: safe + 12, borderTopWidth: 1, borderColor: C.line }}><View style={u.wide}>{foot}</View></View>}
      </View>
    </View>
  );
}
/** نافذة تطلع من تحت */
export function Sheet({ open, close, children }: { open: boolean; close: () => void; children: ReactNode }) {
  const { height } = useWindowDimensions(), { bottom, top } = useSafeAreaInsets(), a = useRef(new Animated.Value(0)).current;
  const [on, setOn] = useState(open), last = useRef(children);
  if (open) last.current = children;
  useEffect(() => {
    if (open) setOn(true);
    Animated.timing(a, { toValue: open ? 1 : 0, duration: open ? 280 : 200, easing: Easing.out(Easing.cubic), useNativeDriver: !web }).start(({ finished }) => { if (finished && !open) setOn(false); });
  }, [open, a]);
  return (
    <Modal visible={on || open} transparent statusBarTranslucent onRequestClose={close} animationType="none"><Dir>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#06232fc4', opacity: a }]}><Pressable style={{ flex: 1 }} onPress={close} accessibilityLabel="إغلاق" /></Animated.View>
      <Animated.View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }) }] }}>
        <View style={{ width: '100%', maxWidth: 480, maxHeight: height - top - 24, borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden', backgroundColor: C.paper }}>
          <LinearGradient colors={[C.press, C.paper]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 260 }} />
          <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 20, paddingBottom: bottom + 22 }}>{last.current}</ScrollView>
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="إغلاق" style={{ position: 'absolute', top: 10, end: 8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon n="x" s={18} c={C.soft} /></Pressable>
        </View>
      </Animated.View>
    </Dir></Modal>
  );
}
export const H = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <T s={16} w={700} style={[{ marginTop: 20, marginBottom: 8 }, style]}>{children}</T>;

export const u = StyleSheet.create({
  wide: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  lg: { width: 27, height: 27, borderRadius: 8, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#0b24311f' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 26, paddingVertical: 3, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: '#0b24311f' },
  live: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.red, borderRadius: 99, paddingHorizontal: 9, alignSelf: 'center' },
  moved: { alignSelf: 'center', marginTop: 3, paddingHorizontal: 8, borderRadius: 99, backgroundColor: '#FFE3C2' },
  card: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 14, paddingVertical: 11, minHeight: 58 },
  btn: { minHeight: 52, borderRadius: 16, overflow: 'hidden', flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  ghost: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#15607f47' },
  seg: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.mist, paddingHorizontal: 4 },
});
