import { Plan } from './reminders';
import type { Settings } from './store';
export type Perm = 'granted' | 'denied' | 'ask';
export const perm = async (): Promise<Perm> => 'granted';
export const askPerm = perm;
export const pushToken = async () => '';
export const schedule = async (ps: Plan[], _: Settings) => { (globalThis as { __plan?: Plan[] }).__plan = ps; };
export const onOpen = (_: (id: string, share: boolean) => void) => () => {};
