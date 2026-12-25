import { HStack, Image, Spacer, Text, VStack, ZStack, Circle } from '@expo/ui/swift-ui';
import { aspectRatio, background, containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, padding, resizable, shapes, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { EMPTY, type WProps } from './widget-plan';

/** يشتغل في بيئة معزولة: كل ثابت ودالة لازم تكون داخل الدالة نفسها */
const MatchWidget = (p: WProps, env: WidgetEnvironment) => {
  'widget';
  const lock = env.widgetFamily === 'accessoryRectangular', small = env.widgetFamily === 'systemSmall';
  const white = foregroundStyle('#FFFFFF'), ice = foregroundStyle('#DDF0F8');
  const bg = containerBackground(lock ? '#00000000' : { type: 'linearGradient', colors: ['#2B7FA5', '#185672', '#0B3A50'], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } }, 'widget');
  const url = widgetURL('jadwal://match/' + encodeURIComponent(p.id));
  const dark = (h: string) => 0.299 * parseInt(h.slice(1, 3), 16) + 0.587 * parseInt(h.slice(3, 5), 16) + 0.114 * parseInt(h.slice(5, 7), 16) <= 165;
  const crest = (src: string, name: string, s: number, c: string) => (
    <ZStack modifiers={[frame({ width: s, height: s })]}>
      <Circle modifiers={[foregroundStyle('#F4F7F9'), frame({ width: s, height: s })]} />
      {c && !src ? <Circle modifiers={[foregroundStyle(c), frame({ width: s * 0.91, height: s * 0.91 })]} /> : null}
      {src
        ? <Image uiImage={src} modifiers={[resizable(), aspectRatio({ contentMode: 'fit' }), frame({ width: s * 0.66, height: s * 0.66 })]} />
        : <Text modifiers={[font({ size: s * 0.42, weight: 'bold' }), foregroundStyle(!c ? '#15607F' : dark(c) ? '#FFFFFF' : '#0B2431')]}>{name.replace(/^ال/, '').slice(0, 1)}</Text>}
    </ZStack>
  );
  if (!p.id) return (
    <VStack spacing={6} modifiers={[bg]}>
      <Text modifiers={[font({ size: lock ? 13 : 15, weight: 'bold' }), white]}>جدول المباريات</Text>
      <Text modifiers={[font({ size: 12 }), ice, lineLimit(2), minimumScaleFactor(0.7)]}>افتح التطبيق لعرض المباراة القادمة</Text>
    </VStack>
  );
  if (lock) return (
    <VStack spacing={1} modifiers={[bg, url]}>
      <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1), minimumScaleFactor(0.6)]}>{p.home + ' × ' + p.away}</Text>
      <Text modifiers={[font({ size: 13, weight: 'semibold' }), lineLimit(1), minimumScaleFactor(0.7)]}>{p.time + ' · ' + p.sub}</Text>
      {p.ch ? <Text modifiers={[font({ size: 12 }), lineLimit(1), minimumScaleFactor(0.7)]}>{p.ch}</Text> : null}
    </VStack>
  );
  if (small) return (
    <VStack spacing={5} modifiers={[bg, url]}>
      <HStack spacing={8}>{crest(p.hi, p.home, 42, p.hc)}{crest(p.ai, p.away, 42, p.ac)}</HStack>
      <Text modifiers={[font({ size: 12, weight: 'semibold' }), white, lineLimit(1), minimumScaleFactor(0.55)]}>{p.home + ' × ' + p.away}</Text>
      <Text modifiers={[font({ size: 27, weight: 'semibold', design: 'serif' }), white, lineLimit(1)]}>{p.time}</Text>
      <Text modifiers={[font({ size: 11 }), ice, lineLimit(1), minimumScaleFactor(0.7)]}>{p.ch && !p.on ? p.ch : p.sub}</Text>
    </VStack>
  );
  const side = (src: string, name: string, c: string) => (
    <VStack spacing={6} modifiers={[frame({ maxWidth: 1000 })]}>
      {crest(src, name, 50, c)}
      <Text modifiers={[font({ size: 14, weight: 'bold' }), white, lineLimit(1), minimumScaleFactor(0.6)]}>{name}</Text>
    </VStack>
  );
  return (
    <VStack spacing={8} modifiers={[bg, url]}>
      <Text modifiers={[font({ size: 12.5, weight: 'semibold' }), ice, lineLimit(1), minimumScaleFactor(0.7)]}>{p.league}</Text>
      <HStack spacing={6}>
        {side(p.hi, p.home, p.hc)}
        <VStack spacing={2}>
          <Text modifiers={[font({ size: 30, weight: 'semibold', design: 'serif' }), white, lineLimit(1)]}>{p.time}</Text>
          <Text modifiers={[font({ size: 11.5 }), ice, lineLimit(1)]}>{p.sub}</Text>
        </VStack>
        {side(p.ai, p.away, p.ac)}
      </HStack>
      {p.ch ? <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle('#0B2431'), lineLimit(1), padding({ horizontal: 10, vertical: 3 }), background('#FFFFFF', shapes.capsule())]}>{p.ch}</Text> : <Spacer minLength={0} />}
    </VStack>
  );
};
export default createWidget('MatchWidget', MatchWidget, EMPTY);
