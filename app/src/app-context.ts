import { createContext, useContext } from 'react';
import { Day, Match, Pick, TeamsFile } from './model';
import { Settings } from './store';

export type SheetState = { k: 'match'; id: string; hour?: number } | { k: 'hour'; h: number } | { k: 'device'; from?: SheetState } | { k: 'share'; id: string } | { k: 'day'; title: string } | null;
export type PageState = 'teams' | 'chans' | null;
export type Ctx = {
  S: Settings; set: (p: Partial<Settings>) => void; day: Day | null; days: Day[]; teams: TeamsFile | null; nt: string[]; now: number; goals: boolean;
  sheet: (s: SheetState) => void; page: (p: PageState) => void;
  bell: (m: Match) => void; belled: (m: Match) => boolean; follow: (t: Pick) => void;
};
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);
