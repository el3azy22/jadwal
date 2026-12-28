# سيرفر الأهداف (Supabase)
يسأل المصدر عن المباريات الجارية (Highlightly كل دقيقة، أو API-Football كل 15 ثانية)، ويرسل الهدف عبر Expo للي يتابع الفريق أو ضغط جرس المباراة.
- `supabase/functions/jadwal/core.ts` منطق الأهداف، و`app.ts` الطلبات والقاعدة، و`index.ts` بداية التشغيل.
- `source.ts` المصادر. السر `HIGHLIGHTLY_KEY` (أو `APIF_KEY`) يحدد المصدر، محفوظ في Supabase بس، وما ينكتب هني أبداً.
- التشغيل: `migrations/` ثم نشر الدالة بدون التحقق من JWT (تتحقق بنفسها) ثم `cron.sql`، وبعدها عنوان الدالة في `data/push.json`.
- وقف مؤقت: `on` = `false` في جدول `goals.kv`. و`POST /probe` بنفس السر `x-tick` يفحص المصدر بطلب واحد.
- الفحص: `npm test`، ومع القاعدة: `PG=postgres://… npm test`.
