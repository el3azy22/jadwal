import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { TASK } from './config';
import { refreshAll } from './refresh';

/** النظام يشغّلها على فترات عشان تتم التنبيهات والودجت على آخر جدول */
TaskManager.defineTask(TASK, async () => {
  try { await refreshAll(); return BackgroundTask.BackgroundTaskResult.Success; } catch { return BackgroundTask.BackgroundTaskResult.Failed; }
});
export const startBackground = () => BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 180 }).catch(() => {});
