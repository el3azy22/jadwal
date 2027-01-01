# تطبيق جدول المباريات (Expo SDK 58)
- البيانات من `el3azy.com/jadwal/data/` (نفس ملفات الصفحة) + `data/teams.json` من `tools/app_teams.py`.
- `src/config.ts`: `CRESTS = false` يبدل كل الشعارات بألوان الأندية والأسماء (نسخة بديلة لو رفضت أبل الشعارات).
- التنبيه قبل المباراة محلي (`src/reminders.ts` ثم `src/notify.ts`)، وتتجدد عند فتح التطبيق وبالخلفية (`src/background.ts`).
- تنبيه الأهداف من سيرفر (`../server`): `src/push.ts` يسجل الجهاز. عنوان السيرفر في `data/push.json`، وفاضي = الخاصية مخفية.
- الصورة الكبيرة للإشعار: `targets/notify` (Swift) يضيفها `plugins/notify.js`، وبياناتها من `src/notify-card.ts` أو السيرفر. قبل كل نسخة: `python app/tools/notify_crests.py` عشان شعارات الفرق اليديدة. وتجربتها على آيفون تجريبي: `.github/workflows/notify-look.yml`.
- الودجت `src/MatchWidget.tsx`: دالة معزولة، لا تستخدم فيها أي شيء معرّف خارجها.
- فحص: `npm ci && npm run check`، ومعاينة بالمتصفح: `npx expo export --platform web`.
- تعديل صغير بدون نسخة متجر (من 1.0.3): `ota/run.txt` ثم `scripts/ota.js` عبر `.github/workflows/ota.yml` على main. يوصل للي عندهم نفس رقم النسخة، وينزل يوم يفتحون التطبيق ويظهر في الفتحة اللي بعدها. لو تغيّر شي ثابت (مكتبة، إضافة، Swift، app.json) يوقف ويطلب نسخة متجر، فلا تدمج تغيير ثابت عقب آخر بناء إلا مع بناء يديد. التجربة: `.github/workflows/ota-test.yml`.
