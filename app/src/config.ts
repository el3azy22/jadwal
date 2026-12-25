export const BASE = 'https://el3azy.com/jadwal/';
export const PRIVACY = BASE + 'privacy.html';
/** false = دوائر بألوان الأندية وأول حرف، وأسماء القنوات والبطولات مكتوبة. أول نسخة في المتجر بدون شعارات لأن ما عندنا إذن من أصحابها. الصفحة ما تتأثر */
export const CRESTS = false;
export const TASK = 'jadwal-refresh';

export const C = {
  em: '#15607F', deep: '#0B3A50', ink: '#0B2431', soft: '#435C68', paper: '#CFE1EA', line: '#0b24311a',
  /** سطح فاتح للأزرار غير المختارة والدوائر، ولون الضغط والاختيار */
  mist: '#E6F0F5', press: '#E4F1F7', pale: '#F5FAFD',
  ice: '#BFE3F2', red: '#E0402C', sky: '#DDF0F8', dial: '#08293A', arc: '#0D4A66',
};
/** تدرج واحد لكل الأشرطة الغامقة: عنوان البطولة، شريط الساعات، المؤسس */
export const BAR = ['#1B6887', '#10465F'] as const;
