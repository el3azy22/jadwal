export const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
export const TZ: Record<string, string> = {
  'Asia/Dubai': 'الإمارات', 'Asia/Muscat': 'عُمان', 'Asia/Riyadh': 'السعودية', 'Asia/Kuwait': 'الكويت', 'Asia/Qatar': 'قطر', 'Asia/Bahrain': 'البحرين',
  'Asia/Baghdad': 'العراق', 'Asia/Amman': 'الأردن', 'Asia/Damascus': 'سوريا', 'Asia/Hebron': 'فلسطين', 'Asia/Beirut': 'لبنان', 'Asia/Aden': 'اليمن',
  'Africa/Cairo': 'مصر', 'Africa/Khartoum': 'السودان', 'Africa/Tripoli': 'ليبيا', 'Africa/Tunis': 'تونس', 'Africa/Algiers': 'الجزائر',
  'Africa/Casablanca': 'المغرب', 'Africa/Nouakchott': 'موريتانيا',
};
export type Clock = { h: number; m: number; d: string };

let device = 'Asia/Dubai';
try { device = Intl.DateTimeFormat().resolvedOptions().timeZone || device; } catch {}
let zone = '';
export const setZone = (z: string) => { zone = z; };
export const tz = () => zone || device;
export const tzName = () => (TZ[tz()] ? 'بتوقيت ' + TZ[tz()] : 'بتوقيت جهازك');

const FMT: Record<string, Intl.DateTimeFormat> = {};
const fmt = (z: string) => (FMT[z] ??= new Intl.DateTimeFormat('en-GB', { hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: z }));
/** الوقت المحلي للّحظة t */
export function loc(t: number, z = tz()): Clock {
  let f: Intl.DateTimeFormat;
  try { f = fmt(z); } catch { f = fmt('Asia/Dubai'); }
  // 24/12/2026, 19:35
  const [d, mo, y, h, m] = f.format(t).match(/\d+/g)!;
  return { h: +h % 24, m: +m, d: `${y}-${mo}-${d}` };
}
export const dO = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const shift = (s: string, n: number) => { const d = dO(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
/** اليوم الجديد يبدأ 4 فجراً بتوقيت الإمارات */
export const realDay = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);
export const longDay = (s: string) => { const d = dO(s); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
/** التاريخ في الصور والمنشورات: معاه السنة، لأنها تنحفظ وتنتشر */
export const fullDay = (s: string) => `${longDay(s)} ${dO(s).getUTCFullYear()}`;
export const hm = (c: Clock) => (c.h % 12 || 12) + ':' + String(c.m).padStart(2, '0');
export const per = (c: Clock) => (c.h < 5 ? (c.h ? 'بعد منتصف الليل' : 'منتصف الليل') : c.h < 12 ? 'صباحاً' : c.h < 15 ? 'ظهراً' : c.h < 18 ? 'عصراً' : 'مساءً');
export const ap = (c: Clock) => (c.h < 12 ? 'ص' : 'م');
export const cnt = (n: number) => (n === 1 ? 'مباراة واحدة' : n === 2 ? 'مباراتان' : n % 100 >= 3 && n % 100 <= 10 ? n + ' مباريات' : n + ' مباراة');
export const teamsCnt = (n: number) => (n === 1 ? 'فريق واحد' : n === 2 ? 'فريقان' : n % 100 >= 3 && n % 100 <= 10 ? n + ' فرق' : n + ' فريقاً');
