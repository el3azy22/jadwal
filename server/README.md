# سيرفر الأهداف (Supabase)
كل 15 ثانية يسأل API-Football عن المباريات الجارية، ويرسل الهدف عبر Expo للي يتابع الفريق أو ضغط جرس المباراة.
- `supabase/functions/jadwal/core.ts` منطق الأهداف، و`app.ts` الطلبات والقاعدة، و`index.ts` بداية التشغيل.
- السر `APIF_KEY` محفوظ في Supabase بس، وما ينكتب هني أبداً.
- التشغيل: `migrations/` ثم نشر الدالة بدون التحقق من JWT (تتحقق بنفسها) ثم `cron.sql`، وبعدها عنوان الدالة في `data/push.json`.
- الفحص: `npm test`، ومع القاعدة: `PG=postgres://… npm test`.
