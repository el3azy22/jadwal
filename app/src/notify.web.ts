import { Plan } from './reminders';
import type { Fresh } from './model';
import type { Settings } from './store';
export type Perm = 'granted' | 'denied' | 'ask';
export const perm = async (): Promise<Perm> => 'granted';
export const askPerm = perm;
export const pushToken = async () => '';
export const schedule = async (ps: Plan[], _: Settings) => { (globalThis as { __plan?: Plan[] }).__plan = ps; };
export const onOpen = (_: (id: string, share: boolean) => void) => () => {};
/** معاينة المتصفح: الاختبار ينادي __goal مكان إشعار الهدف */
export const onGoal = (f: (id: string, x?: Fresh) => void) => { (globalThis as { __goal?: typeof f }).__goal = f; return () => {}; };
export const goalWaiting = async () => false;
