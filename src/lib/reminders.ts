import type { AppData } from '../data/appData';
import type { ReminderCfg } from '../data/types';
import { dayLogOn, dayTotals, finishedSessions, activeSession, planDayForDate, targetOn, checkinOn } from './derive';
import { minutesOfDay, parseHM, weekdayOf } from './dates';
import { fmt } from './units';

export const GRACE_MIN = 45;
export interface DueReminder { cfg: ReminderCfg; message: string; key: string }

/** Ist die Aufgabe hinter der Erinnerung bereits erledigt? → dann keine Benachrichtigung. */
export function isDone(d: AppData, rule: string, today: string): boolean {
  const pd = planDayForDate(d, today); const isTrain = pd?.type === 'train';
  const sess = finishedSessions(d).some(s => s.date === today) || !!activeSession(d);
  const entries = d.foodLog.filter(e => e.date === today);
  switch (rule) {
    case 'weightMissing': return d.weights.some(w => w.date === today);
    case 'checkinMissing': { const c = checkinOn(d, today); return !!c && (c.skipped || c.sleepHours !== undefined || c.energy !== undefined || c.recovery !== undefined); }
    case 'lunchMissing': return entries.some(e => e.slot === 'lunch');
    case 'trainingDayNoPre': return !isTrain || sess || entries.some(e => e.slot === 'pre');
    case 'trainingPending': return !isTrain || sess;
    case 'macrosOpen': { const t = targetOn(d, today), x = dayTotals(d, today); return t.kcal - x.kcal < 150 && t.protein - x.protein < 10; }
    case 'creatineMissing': return !!dayLogOn(d, today)?.creatine;
    default: return false;
  }
}
export function messageFor(d: AppData, cfg: ReminderCfg, today: string): string {
  if (cfg.rule === 'macrosOpen') { const t = targetOn(d, today), x = dayTotals(d, today); return `Dir fehlen noch ${fmt(Math.max(0, t.kcal - x.kcal))} kcal und ${fmt(Math.max(0, t.protein - x.protein))} g Protein.`; }
  if (cfg.rule === 'trainingPending') { const pd = planDayForDate(d, today); return pd ? `Dein heutiges Training steht an: ${pd.name}.` : cfg.message; }
  return cfg.message;
}
export function inQuietHours(d: AppData, nowTs: number): boolean {
  const q = d.settings.quietHours; if (!q.enabled) return false; const m = minutesOfDay(nowTs, d.settings.timezone); const a = parseHM(q.from), b = parseHM(q.to);
  return a <= b ? m >= a && m < b : m >= a || m < b;
}
/** Fällige Erinnerungen jetzt (rein, testbar). `fired`: bereits ausgelöste Schlüssel; `lastFiredTs`: Zeitpunkt der letzten Benachrichtigung (Mindestabstand). */
export function dueReminders(d: AppData, nowTs: number, today: string, fired: Set<string>, lastFiredTs = 0): DueReminder[] {
  if (inQuietHours(d, nowTs)) return [];
  const m = minutesOfDay(nowTs, d.settings.timezone); const wd = weekdayOf(today); const out: DueReminder[] = [];
  for (const cfg of d.settings.reminders) {
    if (!cfg.enabled) continue; if (cfg.weekdays && !cfg.weekdays.includes(wd)) continue;
    const t = parseHM(cfg.time); if (m < t || m >= t + GRACE_MIN) continue;
    const key = `${today}:${cfg.id}`; if (fired.has(key)) continue;
    if (isDone(d, cfg.rule, today)) continue;
    out.push({ cfg, key, message: messageFor(d, cfg, today) });
  }
  if (out.length && nowTs - lastFiredTs < d.settings.minGapMin * 60000) return [];
  return out.slice(0, 1);           // höchstens eine Benachrichtigung je Durchlauf – vermeidet Doppelungen
}
export function notifSupport(): { supported: boolean; permission: NotificationPermission | 'unsupported'; standalone: boolean; ios: boolean } {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = (navigator as any).standalone === true || matchMedia('(display-mode: standalone)').matches;
  const supported = 'Notification' in window;
  return { supported, permission: supported ? Notification.permission : 'unsupported', standalone, ios };
}
export async function showNotification(title: string, body: string, tag: string) {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(title, { body, tag, icon: './icons/icon-192.png', badge: './icons/icon-192.png' } as NotificationOptions); return true; }
    new Notification(title, { body, tag, icon: './icons/icon-192.png' }); return true;
  } catch { return false; }
}
