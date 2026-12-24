import { Directory, File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';
import { BASE, CRESTS } from './config';
import MatchWidget from './MatchWidget';
import { Day } from './model';
import type { Settings } from './store';
import { EMPTY, props, timeline } from './widget-plan';

/** الودجت ما يقدر ينزّل صور، فننزّل شعارات مبارياته في المجلد المشترك */
async function crests(names: string[]) {
  const got: Record<string, string> = {};
  if (!CRESTS || !widgetsDirectory) return got;
  const dir = new Directory(widgetsDirectory);
  await Promise.all(names.map(async n => {
    try {
      const f = new File(dir, n);
      if (!f.exists) await File.downloadFileAsync(`${BASE}c/${n}`, f, { idempotent: true });
      got[n] = f.uri;
    } catch {}
  }));
  try { dir.list().forEach(f => { if (f instanceof File && !names.includes(f.name)) f.delete(); }); } catch {}
  return got;
}
export async function updateWidget(s: Settings, days: Day[], nt: string[]) {
  const tl = timeline(s, days, nt);
  const logos = [...new Set(tl.flatMap(x => (x.m && x.d ? [x.d.raw.teams[x.m.home].logo, x.d.raw.teams[x.m.away].logo] : [])).filter((x): x is string => !!x))];
  const got = await crests(logos), img = (l?: string) => (l && got[l]) || '';
  MatchWidget.updateTimeline(tl.length ? tl.map(x => ({ date: new Date(x.at), props: x.m && x.d ? props(x.d, x.m, x.on, img) : EMPTY })) : [{ date: new Date(), props: EMPTY }]);
}
