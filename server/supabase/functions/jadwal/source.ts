/** مصدر الأهداف. عشان نبدل المصدر: دالة ثانية ترجع نفس الشكل (Fixture في core.ts)، ونمررها في index.ts. الباقي ما يتغير. */
import type { Fixture } from './core.ts';
/** count ينادى قبل كل طلب: يعد ويوقف عند حد الباقة */
export type SourceEnv = { fetch: typeof fetch; key: string; count: () => Promise<void> };
export type Source = {
  /** أكثر طلبات نسمح فيها في اليوم */
  max: number;
  /** المباريات الجارية الحين. events اختياري: لو ناقص نسأل byId عند تغير النتيجة */
  live: () => Promise<Fixture[]>;
  /** مباريات بأرقامها مع أحداثها */
  byId: (ids: number[]) => Promise<Fixture[]>;
};

export function apiFootball(e: SourceEnv): Source {
  async function get(q: string): Promise<Fixture[]> {
    await e.count();
    const r = await e.fetch('https://v3.football.api-sports.io/fixtures?' + q, { headers: { 'x-apisports-key': e.key }, signal: AbortSignal.timeout(10000) }), j = await r.json();
    if (!r.ok || (j.errors && Object.keys(j.errors).length)) throw new Error('api ' + r.status + ' ' + JSON.stringify(j.errors ?? '').slice(0, 200));
    return j.response;
  }
  return {
    max: 7200, // الباقة 7500 طلب في اليوم
    live: () => get('live=all'),
    byId: async ids => { const out: Fixture[] = []; for (let i = 0; i < ids.length; i += 20) out.push(...(await get('ids=' + ids.slice(i, i + 20).join('-')))); return out; },
  };
}
