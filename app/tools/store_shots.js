// صور المتجر من التطبيق نفسه ← ../store/APP_IPHONE_67 و61
// npx expo export --platform web --output-dir <dist>، ثم: node tools/store_shots.js <dist> <مجلد فيه data/ ليوم الصور>
// بيانات الصور: 25 ديسمبر 2026، من ../tools/data/day_*.json والمباريات كلها NS، والساعة 1:41 الظهر.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [DIST, DAY] = process.argv.slice(2), ROOT = path.resolve(__dirname, '../..'), OUT = path.resolve(__dirname, '../store');
const NOW = new Date('2026-12-25T09:41:00Z'), W = 402, H = 872;
const TEAM = JSON.parse(fs.readFileSync(path.join(DAY, 'data/teams.json'))).sections.flatMap(s => s.lists.flatMap(l => l.c)).find(t => t.i === 'uae_shababahli');
const tab = n => p => p.getByRole('tab', { name: n }).click(), wait = ms => new Promise(r => setTimeout(r, ms));
const card = p => p.getByRole('button').filter({ hasText: 'دوري أدنوك للمحترفين' }).last().click();
const SHOTS = [
  ['1-home', 'كل مباريات اليوم\nفي ساعة واحدة', 'المواعيد والبطولات بنظرة واحدة', async () => {}],
  ['2-match', 'اعرف القناة والمعلق', 'الملعب، وكل معلق بجانب قناته', card],
  ['3-team', 'فريقك أولاً', 'مباراته بألوانه في صفحة خاصة', async p => { await tab('فريقي')(p); await wait(400); await p.mouse.move(200, 500); await p.mouse.wheel(0, 330); }],
  ['4-search', 'ابحث عن أي فريق', 'مبارياته القادمة في صفحة واحدة', async p => { await tab('بحث')(p); await wait(700); await p.getByRole('button', { name: TEAM.n, exact: true }).first().click(); }],
  ['5-bell', 'نذكّرك قبل المباراة', 'اختر الوقت، ويصلك التنبيه والتطبيق مغلق', tab('تنبيهاتي')],
  ['6-list', 'جدول مرتّب بالساعة', 'كل بطولة وقنواتها في مكان واحد', async p => { await p.mouse.move(200, 500); await p.mouse.wheel(0, 640); }],
  ['7-day', 'شارك جدول اليوم', 'كل المباريات في صورة واحدة', p => p.getByRole('button', { name: /شارك جدول/ }).first().click()],
  ['8-share', 'شارك المباراة بصورة', 'جاهزة للإرسال والستوري', async p => { await card(p); await wait(700); await p.getByRole('button', { name: 'شارك المباراة' }).click(); }],
];
const font = w => `@font-face{font-family:A;font-weight:${w};src:url(data:font/ttf;base64,${fs.readFileSync(require.resolve(`@expo-google-fonts/alexandria/${{ 400: '400Regular/Alexandria_400Regular', 600: '600SemiBold/Alexandria_600SemiBold', 700: '700Bold/Alexandria_700Bold' }[w]}.ttf`, { paths: [process.cwd(), __dirname] })).toString('base64')})}`;
const bar = '<div class="t">1:41</div><div class="is"></div><svg class="ic" width="226" height="40" viewBox="0 0 226 40" fill="#fff"><rect x="0" y="24" width="9" height="13" rx="2.500"/><rect x="14" y="17" width="9" height="20" rx="2.500"/><rect x="28" y="10" width="9" height="27" rx="2.500"/><rect x="42" y="3" width="9" height="34" rx="2.500"/><g fill="none" stroke="#fff" stroke-width="7"><path d="M75 14a36 36 0 0 1 46 0M83 24a23 23 0 0 1 30 0"/></g><path d="M98 37l-8-8a12 12 0 0 1 16 0z"/><rect x="146" y="5" width="66" height="31" rx="9" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><rect x="151" y="10" width="56" height="21" rx="5"/><rect x="216" y="15" width="5" height="11" rx="2.500" fill-opacity=".5"/></svg>';
const page = ([, h, s], img, band) => `<style>${[400, 600, 700].map(font).join('')}*{margin:0;box-sizing:border-box}body{width:1320px;height:2868px;overflow:hidden;font-family:A;direction:rtl;position:relative;background:radial-gradient(900px 700px at 50% 800px,#2A7D9F66,transparent),linear-gradient(#1C6786,#1A5D7B 35%,#0E3E55)}
.h{position:absolute;top:0;height:462px;width:100%;display:flex;flex-direction:column;justify-content:flex-end;text-align:center;color:#fff}h1{font-size:104px;line-height:132px;font-weight:700;white-space:pre-line}p{font-size:50px;line-height:78px;color:#CDE8F5;margin-top:12px}
.f{position:absolute;left:155px;top:616px;width:1010px;height:2126px;border-radius:150px;background:linear-gradient(135deg,#E6EDF1,#93AAB6 35%,#D5E0E6 65%,#8CA3AF);padding:16px;box-shadow:0 40px 90px #04202e88}.b{width:100%;height:100%;border-radius:134px;background:#04141C;padding:12px}.s{position:relative;width:954px;height:2070px;border-radius:122px;overflow:hidden;direction:ltr}.s>.im{width:954px;height:2070px;display:block}
.t{position:absolute;left:96px;top:48px;font-size:40px;line-height:50px;font-weight:700;color:#fff}.is{position:absolute;left:342px;top:30px;width:270px;height:78px;border-radius:40px;background:#000}.ic{position:absolute;right:78px;top:53px}</style>
<div class="h"><h1>${h}</h1><p>${s}</p></div><div class="f"><div class="b"><div class="s"><img class="im" src="data:image/png;base64,${img}">${band ? `<img style="position:absolute;top:0;left:0;width:100%;height:140px" src="data:image/png;base64,${band}">` : ''}${bar}</div></div></div>`;

(async () => {
  const b = await chromium.launch();
  const one = async S => {
    const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, locale: 'ar', timezoneId: 'Asia/Dubai' });
    await c.route('**/*', r => {
      const u = new URL(r.request().url()), q = decodeURIComponent(u.pathname);
      const f = u.host === 'x.test' ? path.join(DIST, q === '/' ? 'index.html' : q) : q.startsWith('/jadwal/data/') ? path.join(DAY, q.slice(8)) : q.startsWith('/jadwal/') ? path.join(ROOT, q.slice(8)) : '';
      return f && fs.existsSync(f) ? r.fulfill({ path: f, headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } });
    });
    await c.addInitScript(t => localStorage.setItem('settings', JSON.stringify({ onb: true, teams: [t], tz: 'Asia/Dubai' })), TEAM);
    const p = await c.newPage(), cdp = await c.newCDPSession(p);
    p.on('pageerror', e => console.log(S[0], e.message));
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, bottom: 24 } });
    await p.clock.install({ time: NOW });
    await p.goto('http://x.test/'); await wait(3500);
    await S[3](p); await wait(1800);
    // المتصفح يخلط تدرجات بطاقتين لنفس المباراة لو وحدة منهم في صفحة مخفية
    await p.evaluate(() => document.querySelectorAll('[id]').forEach(e => { if (e.closest('svg') && !e.closest('svg').getBoundingClientRect().width) e.removeAttribute('id'); }));
    await wait(200);
    // الصفحة النازلة تمر تحت الساعة والبطارية: شريط بلون طرف الشاشة عشان ما يختلط الكلام
    const band = ['1', '4', '5'].includes(S[0][0]) ? '' : (await p.screenshot({ clip: { x: 2, y: 60, width: 1, height: 1 } })).toString('base64');
    const img = (await p.screenshot()).toString('base64'); await c.close();
    for (const [dir, w, h] of [['APP_IPHONE_67', 1320, 2868], ['APP_IPHONE_61', 1206, 2622]]) {
      const x = await b.newPage({ viewport: { width: w, height: h } });
      await x.setContent(page(S, img, band)); await x.addStyleTag({ content: `html{zoom:${w / 1320}}body{height:${h * 1320 / w}px}` });
      await x.evaluate(() => document.fonts.ready); await wait(200);
      await x.screenshot({ path: path.join(OUT, dir, S[0] + '.jpg'), type: 'jpeg', quality: 92 }); await x.close();
    }
  };
  for (let i = 0; i < SHOTS.length; i += 4) await Promise.all(SHOTS.slice(i, i + 4).map(one));
  await b.close();
})();
