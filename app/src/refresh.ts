import { Day, load, TeamsFile } from './model';
import { schedule } from './notify';
import { plan } from './reminders';
import { dropOldDays, fetchDay, fetchTeams, readSettings, Settings } from './store';
import { realDay, shift } from './time';
import { updateWidget } from './widget';

/** التنبيهات والودجت من نفس البيانات */
export async function sync(s: Settings, days: Day[], f: TeamsFile | null) {
  const nt = f?.nt ?? [];
  await Promise.all([schedule(plan(s, days, nt), s), updateWidget(s, days, nt).catch(e => console.warn('widget', e))]);
}
/** تحديث كامل بالخلفية */
export async function refreshAll() {
  const s = await readSettings(), today = realDay(), dates = [today, shift(today, 1)];
  const [f, ...r] = await Promise.all([fetchTeams(), ...dates.map(d => fetchDay(d, today))]);
  await dropOldDays([shift(today, -1), ...dates]);
  const days = r.filter(x => !!x).map(x => load(x.raw));
  if (days.length) await sync(s, days, f);
}
