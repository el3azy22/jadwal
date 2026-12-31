import { Alexandria_400Regular } from '@expo-google-fonts/alexandria/400Regular';
import { Alexandria_500Medium } from '@expo-google-fonts/alexandria/500Medium';
import { Alexandria_600SemiBold } from '@expo-google-fonts/alexandria/600SemiBold';
import { Alexandria_700Bold } from '@expo-google-fonts/alexandria/700Bold';
import { PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display/600SemiBold';
import { useFonts } from 'expo-font';
import * as Haptics from 'expo-haptics';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Linking, Platform, Pressable, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppCtx, Ctx, PageState, SheetState } from './src/app-context';
import { startBackground } from './src/background';
import { C } from './src/config';
import { DayShareView } from './src/DayShare';
import { FindPage } from './src/Find';
import { Home } from './src/Home';
import { after, fresh, Fresh, Day, load, Match, over, Raw, st, TeamsFile } from './src/model';
import * as N from './src/notify';
import { register } from './src/push';
import { sync } from './src/refresh';
import { wants } from './src/reminders';
import { Channels, Reminders, SettingsScreen } from './src/Screens';
import { DeviceSheet, HourSheet, MatchSheet, ShareView } from './src/Sheets';
import { cachedTeams, dropOldDays, fetchDay, fetchGoals, fetchPush, fetchTeams, readSettings, refreshPicks, Settings, writeSettings } from './src/store';
import { TeamsPage } from './src/Teams';
import { loc, realDay, setZone, shift } from './src/time';
import { DarkCtx, Dir, FitCtx, Icon, IconName, Sheet, T } from './src/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});
if (Platform.OS === 'web') { document.documentElement.dir = 'rtl'; document.documentElement.lang = 'ar'; }

const NONE: string[] = [];
type Tab = 'home' | 'find' | 'bell' | 'set';
const TABS: [Tab, string, IconName][] = [['home', 'المباريات', 'clock'], ['find', 'بحث', 'search'], ['bell', 'تنبيهاتي', 'bell'], ['set', 'الإعدادات', 'sliders']];

function Main({ initial }: { initial: Settings }) {
  const { bottom: safe } = useSafeAreaInsets(), barH = 56 + Math.max(safe, 8);
  const [S, setS] = useState(initial), [teams, setTeams] = useState<TeamsFile | null>(null);
  const [now, setNow] = useState(Date.now()), [today, setToday] = useState(realDay()), [cur, setCur] = useState(today);
  const [raws, setRaws] = useState<Record<string, { raw: Raw; off: boolean }>>({}), [miss, setMiss] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<Tab>('home'), [sheet, setSheet] = useState<SheetState>(null), [page, setPage] = useState<PageState>(null), [perm, setPerm] = useState<N.Perm>('ask'), [push, setPush] = useState('');
  const want = useRef<{ id: string; k: 'match' | 'share' } | null>(null);

  const set = useCallback((p: Partial<Settings>) => { if (p.tz !== undefined) setZone(p.tz); setS(o => ({ ...o, ...p })); }, []);
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else writeSettings(S); }, [S]);

  const pull = useCallback(async (ds: string[], t: string) => {
    await Promise.all(ds.map(async d => { const r = await fetchDay(d, t); if (r) setRaws(o => ({ ...o, [d]: r })); setMiss(o => ({ ...o, [d]: !r })); }));
  }, []);
  const refresh = useCallback(async () => { setNow(Date.now()); await pull([...new Set([today, shift(today, 1), cur])], today); }, [pull, today, cur]);

  useEffect(() => { pull([today, shift(today, 1)], today).then(() => pull([shift(today, -1)], today)); dropOldDays([-1, 0, 1].map(n => shift(today, n))); }, [today, pull]);
  const gotTeams = useCallback((f: TeamsFile | null) => { if (!f) return; setTeams(f); setS(o => (o.teams.length ? refreshPicks(o, f) : o)); }, []);
  useEffect(() => { cachedTeams().then(c => { gotTeams(c); return fetchTeams(); }).then(gotTeams); startBackground(); fetchPush().then(setPush); N.perm().then(setPerm); }, [gotTeams]);

  // الهدف يوصل بالإشعار قبل بيانات الصفحة بكم دقيقة: نحط نتيجته على طول، ونجيب الهدافين من السيرفر
  const [live, setLive] = useState<Record<string, Fresh>>({}), [goalAt, setGoalAt] = useState(0);
  useEffect(() => N.onGoal((id, f) => { if (f) setLive(o => ((o[id]?.at ?? 0) < f.at ? { ...o, [id]: after(o[id], f) } : o)); setGoalAt(Date.now()); }), []);
  useEffect(() => {
    const look = () => N.goalWaiting().then(y => { if (y) setGoalAt(Date.now()); });
    look(); const a = AppState.addEventListener('change', s => { if (s === 'active') look(); }); return () => a.remove();
  }, []);
  useEffect(() => {
    if (!push || !goalAt) return;
    // السيرفر يحفظ الهدف قبل ما يرسله. والاسم أحياناً يتأخر، فنسأل مرة ثانية عقب 20 ثانية وعقب دقيقة
    const go = () => fetchGoals(push).then(g => { if (g) setLive(o => ({ ...o, ...Object.fromEntries(Object.entries(g).filter(([k, v]) => v.at >= (o[k]?.at ?? 0) - 3e4).map(([k, v]) => [k, after(o[k], v)])) })); });
    go(); const ids = [2e4, 6e4].map(x => setTimeout(go, x)); return () => ids.forEach(clearTimeout);
  }, [push, goalAt]);

  // نفس الأيام تنبني من جديد لو تغيّر التوقيت المختار
  const built = useMemo(() => Object.fromEntries(Object.entries(raws).map(([k, v]) => [k, load(fresh(v.raw, live))])) as Record<string, Day>, [raws, live, S.tz]);
  const day = built[cur] ?? null, days = useMemo(() => [today, shift(today, 1)].map(d => built[d]).filter(Boolean), [built, today]), nt = useMemo(() => teams?.nt ?? [], [teams]);
  // اليوم في بياناتنا يتبدل 4 فجراً لأن مباريات عقب نص الليل من سهرة اليوم اللي قبله. فعقب نص الليل: «الليلة» لين تخلص المباريات، وبعدها ننتقل لليوم اليديد
  const late = loc(now).d > today, tmr = shift(today, 1), rolled = late && !!built[tmr]?.M.length && !!built[today] && over(built[today], now), shownDay = rolled ? tmr : today, was = useRef(shownDay);
  useEffect(() => { const p = was.current; was.current = shownDay; if (p !== shownDay) setCur(c => (c === p ? shownDay : c)); }, [shownDay]);
  useEffect(() => { if (!days.length) return; const id = setTimeout(() => sync(S, days, teams), 400); return () => clearTimeout(id); }, [S, days, teams, perm]);
  useEffect(() => { const id = setTimeout(() => register(push, S, perm === 'granted'), 1500); return () => clearTimeout(id); }, [push, S.teams, S.bells, S.goals, perm, today]);

  // النتائج: كل دقيقتين وقت المباريات، وكل 5 دقائق في غير وقتها، وفور الرجوع للتطبيق
  const last = useRef(Date.now());
  useEffect(() => {
    const go = () => {
      const t = Date.now(), r = realDay(t);
      setNow(t);
      if (r !== today) { setCur(c => (c === today ? r : c)); setToday(r); return; }
      const d = built[today], busy = d?.M.some(m => ['live', 'wait'].includes(st(m, d.raw.built, t)));
      if (t - last.current > (busy ? 115e3 : 295e3)) { last.current = t; refresh(); fetchTeamsDaily(); }
    };
    const fetchTeamsDaily = () => { if (!teams) fetchTeams().then(gotTeams); };
    const id = setInterval(() => { if (AppState.currentState === 'active') go(); }, 30000), a = AppState.addEventListener('change', s => { if (s === 'active') { go(); N.perm().then(setPerm); } });
    return () => { clearInterval(id); a.remove(); };
  }, [built, today, refresh, teams, gotTeams]);

  // فتح مباراة من التنبيه أو الودجت
  const openMatch = useCallback((id: string, share = false) => { want.current = { id, k: share ? 'share' : 'match' }; setTab('home'); setPage(null); setNow(Date.now()); }, []);
  useEffect(() => {
    const w = want.current; if (!w) return;
    const d = Object.entries(built).find(([, x]) => x.M.some(m => m.id === w.id));
    if (d) { want.current = null; setCur(d[0]); setSheet(w); }
  }, [built, now]);
  useEffect(() => {
    const off = N.onOpen(openMatch), url = (u?: string | null) => { const m = u && /match\/([^/?#]+)/.exec(u); if (m) openMatch(decodeURIComponent(m[1])); };
    Linking.getInitialURL().then(url); const l = Linking.addEventListener('url', e => url(e.url));
    return () => { off(); l.remove(); };
  }, [openMatch]);
  useEffect(() => { const b = BackHandler.addEventListener('hardwareBackPress', () => { if (page) { setPage(null); return true; } if (tab !== 'home') { setTab('home'); return true; } return false; }); return () => b.remove(); }, [page, tab]);

  const ask = useCallback(async () => { const p = await N.askPerm(); setPerm(p); return p; }, []);
  const dayOf = (m: Match) => Object.values(built).find(d => d.M.includes(m));
  const belled = (m: Match) => { const d = dayOf(m); return !!d && S.remind && wants(S, d, m, nt); };
  const bell = (m: Match) => {
    const d = dayOf(m); if (!d) return;
    const v = belled(m) ? 0 : m.t - S.lead * 6e4 > Date.now() ? 1 : 2;
    if (Platform.OS !== 'web') Haptics.selectionAsync();
    const ids = new Set(Object.values(built).flatMap(x => x.M.map(y => y.id)));
    set({ remind: v ? true : S.remind, bells: { ...Object.fromEntries(Object.entries(S.bells).filter(([k]) => ids.has(k))), [m.id]: v } });
    if (v && perm !== 'granted') { if (perm === 'denied') { setSheet(null); setPage(null); setTab('bell'); } else ask(); }
  };
  const follow: Ctx['follow'] = t => { if (Platform.OS !== 'web') Haptics.selectionAsync(); setS(o => ({ ...o, teams: o.teams.some(x => x.i === t.i) ? o.teams.filter(x => x.i !== t.i) : [...o.teams, t] })); };
  const ctx: Ctx = { S, set, day, days, teams, nt, now, goals: !!push, sheet: setSheet, page: setPage, bell, belled, follow };
  const doneFirst = () => { set({ onb: true }); if (S.teams.length && perm === 'ask') ask(); };
  const at = sheet && 'id' in sheet ? Object.values(built).find(d => d.M.some(m => m.id === sheet.id)) : day, m = sheet && 'id' in sheet ? at?.M.find(x => x.id === sheet.id) : undefined;
  const close = () => setSheet(null);

  return (
    <AppCtx.Provider value={ctx}><FitCtx.Provider value={teams?.fit ?? {}}><DarkCtx.Provider value={teams?.dark ?? NONE}>
      <View style={{ flex: 1, backgroundColor: C.paper }}>
        <StatusBar style="light" />
        {!S.onb ? <TeamsPage first done={doneFirst} /> : page === 'teams' ? <TeamsPage back={() => { setPage(null); if (S.teams.length && perm === 'ask') ask(); }} /> : page === 'chans' ? <Channels back={() => setPage(null)} /> : <>
          <View style={{ flex: 1, display: tab === 'home' ? 'flex' : 'none' }}><Home cur={cur} today={shownDay} night={late && !rolled} setCur={d => { setCur(d); if (!raws[d]) pull([d], today); }} off={!!raws[cur]?.off} refresh={refresh} bottom={barH} state={day ? (day.M.length ? 'ok' : 'none') : miss[cur] ? 'err' : 'load'} /></View>
          {tab === 'find' && <FindPage bottom={barH} ask={perm === 'ask' ? ask : undefined} />}
          {tab === 'bell' && <Reminders bottom={barH} perm={perm} ask={ask} />}
          {tab === 'set' && <SettingsScreen bottom={barH} />}
          <View accessibilityRole="tablist" style={{ position: 'absolute', bottom: 0, start: 0, end: 0, height: barH, paddingTop: 6, flexDirection: 'row', backgroundColor: C.pale, borderTopWidth: 1, borderColor: C.line }}>
            {TABS.map(([k, l, i]) => <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} style={{ flex: 1, alignItems: 'center', gap: 2 }}><Icon n={i} s={23} c={tab === k ? C.em : C.soft} /><T s={11.5} w={tab === k ? 700 : 500} c={tab === k ? C.em : C.soft} lh={17}>{l}</T></Pressable>)}
          </View>
        </>}
        <Sheet open={!!sheet} close={close}>
          {sheet?.k === 'match' && m && at ? <MatchSheet m={m} d={at} hour={sheet.hour} /> : sheet?.k === 'share' && m && at ? <ShareView m={m} d={at} /> : sheet?.k === 'day' && day ? <DayShareView d={day} title={sheet.title} /> : sheet?.k === 'hour' && day?.H[sheet.h].length ? <HourSheet h={sheet.h} d={day} /> : sheet?.k === 'device' ? <DeviceSheet d={day ?? days[0] ?? null} done={() => setSheet(sheet.from ?? null)} /> : null}
        </Sheet>
      </View>
    </DarkCtx.Provider></FitCtx.Provider></AppCtx.Provider>
  );
}
export default function App() {
  const [fonts, err] = useFonts({ Alexandria_400Regular, Alexandria_500Medium, Alexandria_600SemiBold, Alexandria_700Bold, PlayfairDisplay_600SemiBold }), [s, setS] = useState<Settings | null>(null);
  useEffect(() => { readSettings().then(setS); }, []);
  const ok = !!s && (fonts || !!err);
  useEffect(() => { if (ok) SplashScreen.hideAsync().catch(() => {}); }, [ok]);
  return <SafeAreaProvider><Dir>{ok ? <Main initial={s} /> : <View style={{ flex: 1, backgroundColor: '#226E92' }} />}</Dir></SafeAreaProvider>;
}
