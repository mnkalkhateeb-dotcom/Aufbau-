/** 12-wöchiger Einstieg (Block 1) und Folgeblöcke. */
import type { DateKey } from '../data/types';
import { diffDays } from './dates';

export interface WeekPlan { week: number; block: number; blockWeek: number; label: string; rir: string; rirMin: number; rirMax: number; focus: string; setFactor: number }
export function programDay(startDate: DateKey, today: DateKey): number { return Math.max(1, diffDays(today, startDate) + 1); }
export function programWeek(startDate: DateKey, today: DateKey): number { return Math.floor((programDay(startDate, today) - 1) / 7) + 1; }

export function weekPlan(week: number): WeekPlan {
  const block = Math.floor((week - 1) / 12) + 1; const bw = ((week - 1) % 12) + 1;
  if (block === 1) {
    if (bw <= 2) return { week, block, blockWeek: bw, label: 'Technik kennenlernen', rir: '3–4', rirMin: 3, rirMax: 4, focus: '1–2 Arbeitssätze je Übung, Technik und Geräteeinstellungen festlegen.', setFactor: 0 };
    if (bw <= 4) return { week, block, blockWeek: bw, label: 'Aufbau der Basis', rir: '2–3', rirMin: 2, rirMax: 3, focus: '2 Arbeitssätze je Übung, saubere Wiederholungen vor Gewicht.', setFactor: 0 };
    if (bw <= 8) return { week, block, blockWeek: bw, label: 'Volumen steigern', rir: '1–2', rirMin: 1, rirMax: 2, focus: 'Schrittweise zum Zielvolumen, Erholung im Blick behalten.', setFactor: [0.6, 0.75, 0.9, 1][bw - 5] };
    return { week, block, blockWeek: bw, label: 'Individuelle Progression', rir: '1–2', rirMin: 1, rirMax: 2, focus: 'Volles Volumen, Fortschritt je Übung nutzen, Regeneration bewerten.', setFactor: 1 };
  }
  return { week, block, blockWeek: bw, label: `Block ${block}`, rir: '1–2', rirMin: 1, rirMax: 2, focus: 'Voller Plan, individuelle Progression. Auswertung am Blockende.', setFactor: 1 };
}
/** Arbeitssätze für eine Übung in der jeweiligen Woche (nie mehr als im Plan). */
export function setsForWeek(planned: number, week: number, enabled = true): number {
  if (!enabled) return planned;
  const w = weekPlan(week); if (w.block > 1) return planned;
  if (w.blockWeek <= 2) return Math.min(planned, planned <= 2 ? 1 : 2);
  if (w.blockWeek <= 4) return Math.min(planned, 2);
  if (w.blockWeek <= 8) return Math.min(planned, Math.max(2, Math.round(planned * w.setFactor)));
  return planned;
}
export function blockDone(startDate: DateKey, today: DateKey): boolean { return programDay(startDate, today) > 84; }
export function dayLabel(startDate: DateKey, today: DateKey): { week: number; day: number; text: string; inBlock1: boolean } {
  const d = programDay(startDate, today); const w = programWeek(startDate, today);
  if (d <= 84) return { week: w, day: d, inBlock1: true, text: `Woche ${w} deiner Aufbauphase · Tag ${d} von 84` };
  const wp = weekPlan(w); return { week: w, day: d, inBlock1: false, text: `Block ${wp.block}, Woche ${wp.blockWeek} · Tag ${d}` };
}
