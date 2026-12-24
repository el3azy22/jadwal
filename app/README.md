# تطبيق جدول المباريات (Expo SDK 58)
- البيانات من `el3azy.com/jadwal/data/` (نفس ملفات الصفحة) + `data/teams.json` من `tools/app_teams.py`.
- `src/config.ts`: `CRESTS = false` يبدل كل الشعارات بألوان الأندية والأسماء (نسخة بديلة لو رفضت أبل الشعارات).
- التنبيهات محلية (`src/reminders.ts` ثم `src/notify.ts`)، وتتجدد عند فتح التطبيق وبالخلفية (`src/background.ts`).
- الودجت `src/MatchWidget.tsx`: دالة معزولة، لا تستخدم فيها أي شيء معرّف خارجها.
- فحص: `npm ci && npm run check`، ومعاينة بالمتصفح: `npx expo export --platform web`.
