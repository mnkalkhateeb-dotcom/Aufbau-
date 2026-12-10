/** Abgeleitete Werte aus den gespeicherten Daten – reine Funktionen, vollständig testbar. */
import type { AppData } from '../data/appData';
import type { CheckIn, DateKey, Exercise, FoodEntry, MuscleId, PlanDay, PlanExercise, Session, SessionExercise, TargetEntry } from '../data/types';
import { addDays, diffDays, range, weekdayOf, weekStartOf } from './dates';
import { DayNutri, evaluateCalories, EvalResult } from './calorieAdjust';
import { HistSession, ProgRec, recommend, workSets, volumeOf } from './progression';
import { setsForWeek, programWeek, weekPlan } from './periodization';
import { sumNutrients, targetFor } from './nutrition';
import { toPoints, currentWeight, WPoint } from './trend';

export const machineKeyOf = (e: Pick<Exercise, 'machineModel' | 'machineNumber'>) => `${e.machineModel.trim().toLowerCase()}|${e.machineNumber.trim().toLowerCase()}`;
export const wpoints = (d: AppData): WPoint[] => toPoints(d.weights);
export function entriesOn(d: AppData, date: DateKey): FoodEntry[] { return d.foodLog.filter(e => e.date === date); }
export function dayTotals(d: AppData, date: DateKey) { return sumNutrients(entriesOn(d, date)); }
export function nutriMap(d: AppData): Map<DateKey, DayNutri> {
  const m = new Map<DateKey, DayNutri>(); const flags = new Map(d.dayLogs.map(l => [l.date, l.nutritionComplete]));
  for (const e of d.foodLog) { const x = m.get(e.date) ?? { date: e.date, kcal: 0, carbs: 0, salt: 0, entries: 0, complete: !!flags.get(e.date) }; x.kcal += e.kcal; x.carbs += e.carbs; x.salt += e.salt ?? 0; x.entries++; m.set(e.date, x); }
  for (const [date, c] of flags) if (c && !m.has(date)) m.set(date, { date, kcal: 0, carbs: 0, salt: 0, entries: 0, complete: true });
  return m;
}
export const targetOn = (d: AppData, date: DateKey): TargetEntry => targetFor(d.targets, date) ?? d.targets[0];
export function lastCalorieChange(targets: TargetEntry[]): DateKey | undefined {
  const s = [...targets].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom) || a.createdAt - b.createdAt);
  let last: DateKey | undefined;
  for (let i = 1; i < s.length; i++) if (s[i].kcal !== s[i - 1].kcal && s[i].source !== 'start') last = s[i].effectiveFrom;
  return last;
}
export const dayLogOn = (d: AppData, date: DateKey) => d.dayLogs.find(l => l.date === date);
export const checkinOn = (d: AppData, date: DateKey): CheckIn | undefined => d.checkins.find(c => c.date === date);
export const firstCreatineDate = (d: AppData): DateKey | undefined => d.dayLogs.filter(l => l.creatine).map(l => l.date).sort()[0];
export const waistSeries = (d: AppData) => d.measurements.filter(m => m.waist).map(m => ({ date: m.date, cm: m.waist! })).sort((a, b) => a.date.localeCompare(b.date));

export function evaluate(d: AppData, today: DateKey): EvalResult {
  const waist = waistSeries(d).filter(w => w.date >= addDays(today, -28));
  return evaluateCalories({ today, phase: d.profile.phase, weights: wpoints(d), days: nutriMap(d), targets: d.targets, rules: d.settings.adjustRules, gainPctMin: d.profile.gainPctMin, gainPctMax: d.profile.gainPctMax, lastChangeDate: lastCalorieChange(d.targets), firstCreatineDate: firstCreatineDate(d), waist });
}
export const avgWeightNow = (d: AppData, today: DateKey) => currentWeight(wpoints(d), today)?.kg ?? d.profile.startWeightKg;

// ── Trainingsplan ────────────────────────────────────────────────────────────
export interface PlanItem { pe: PlanExercise; ex: Exercise; sets: number }
export const planDayForDate = (d: AppData, date: DateKey): PlanDay | undefined => d.planDays.find(p => p.weekday === weekdayOf(date));
export function planItems(d: AppData, dayId: string, date: DateKey): PlanItem[] {
  const wk = programWeek(d.profile.startDate, date); const exMap = new Map(d.exercises.map(e => [e.id, e]));
  return d.planExercises.filter(p => p.dayId === dayId).sort((a, b) => a.order - b.order).flatMap(pe => { const ex = exMap.get(pe.exerciseId); return ex ? [{ pe, ex, sets: setsForWeek(pe.sets, wk, d.settings.periodization) }] : []; });
}
export function estimateMinutes(items: { sets: number; restSec: number }[]): number {
  const sec = items.reduce((s, i) => s + i.sets * (45 + i.restSec) - i.restSec + 120 + 60, 0); return Math.round(sec / 60 / 5) * 5;
}
export const finishedSessions = (d: AppData) => d.sessions.filter(s => s.status !== 'active');
export const activeSession = (d: AppData): Session | undefined => d.sessions.find(s => s.status === 'active');

export function histFor(d: AppData, exerciseId: string, repMin: number, repMax: number, mk: string): { main: HistSession[]; hint?: { weight: number; reps: number; date: DateKey; label: string } } {
  const all: (HistSession & { ts: number; exRange: string })[] = [];
  for (const s of finishedSessions(d)) for (const ex of s.exercises) {
    if (ex.exerciseId !== exerciseId || ex.skipped || !workSets(ex.sets).length) continue;
    all.push({ date: s.date, sets: ex.sets, plannedSets: ex.plannedSets, techniqueOk: ex.techniqueOk, pain: ex.pain, repMin: ex.repMin, repMax: ex.repMax, machineKey: ex.machineKey, aborted: s.status === 'aborted', ts: s.startedAt, exRange: `${ex.repMin}-${ex.repMax}` });
  }
  all.sort((a, b) => a.ts - b.ts);
  const main = all.filter(h => h.machineKey === mk && h.repMin === repMin && h.repMax === repMax);
  if (main.length) return { main };
  const other = all[all.length - 1];
  if (!other) return { main: [] };
  const best = [...workSets(other.sets)].sort((a, b) => b.weight - a.weight)[0];
  const diffMachine = other.machineKey !== mk;
  return { main: [], hint: { weight: best.weight, reps: best.reps, date: other.date, label: diffMachine ? 'Anderes Gerät/Setup' : `Anderer Wiederholungsbereich (${other.repMin}–${other.repMax})` } };
}
export function recoveryFlags(d: AppData, today: DateKey) {
  const c = checkinOn(d, today);
  return { painToday: !!c?.pain, poorRecovery: !!c && ((c.recovery ?? 5) <= 2 || (c.sleepHours ?? 8) < 5.5) };
}
export function progressionFor(d: AppData, item: PlanItem, today: DateKey): ProgRec {
  const { ex, pe } = item; const { main, hint } = histFor(d, ex.id, pe.repMin, pe.repMax, machineKeyOf(ex));
  const w = weekPlan(programWeek(d.profile.startDate, today)); const fl = recoveryFlags(d, today);
  return recommend({ repMin: pe.repMin, repMax: pe.repMax, plannedSets: item.sets, step: ex.weightStep, stack: ex.stack, loadMode: ex.loadMode, history: main, hint, targetRir: w.rir, painToday: fl.painToday, poorRecovery: fl.poorRecovery, bodyKg: avgWeightNow(d, today), barKg: ex.barKg });
}
export function toSessionExercise(item: PlanItem, rec: ProgRec, order: number, rir: string, id: string): SessionExercise {
  const { ex, pe } = item;
  return {
    id, exerciseId: ex.id, nameDe: ex.nameDe, nameEn: ex.nameEn, art: ex.art, primary: ex.primary, secondary: ex.secondary, loadMode: ex.loadMode, weightStep: ex.weightStep, stack: ex.stack, barKg: ex.barKg,
    machineKey: machineKeyOf(ex), plannedSets: item.sets, repMin: pe.repMin, repMax: pe.repMax, restSec: pe.restSec, targetRir: rir, order, techniqueOk: true, pain: false, sets: [],
    rec: { weight: rec.weight, reps: rec.repTargets.join(' / '), headline: rec.headline, reason: rec.reason, kind: rec.kind },
  };
}

// ── Training: Kennzahlen ─────────────────────────────────────────────────────
export function sessionVolume(s: Session, bodyKg = 0): number { return s.exercises.reduce((t, e) => t + (e.skipped ? 0 : volumeOf(e.sets, e.loadMode, bodyKg, e.barKg ?? 0)), 0); }
export function sessionSetsCount(s: Session): number { return s.exercises.reduce((t, e) => t + (e.skipped ? 0 : workSets(e.sets).length), 0); }
export function sessionDurationSec(s: Session, now = Date.now()): number {
  const end = s.endedAt ?? (s.pausedAt ?? now); return Math.max(0, Math.round((end - s.startedAt - s.pausedMs) / 1000));
}
export function trainingWeekStatus(d: AppData, today: DateKey) {
  const ws = weekStartOf(today); const days = range(ws, addDays(ws, 6));
  return days.map(date => {
    const pd = planDayForDate(d, date); const done = finishedSessions(d).filter(s => s.date === date && s.status === 'completed').length > 0;
    const partial = !done && finishedSessions(d).some(s => s.date === date);
    return { date, planDay: pd, done, partial, isToday: date === today, past: date < today, missed: !!pd && pd.type === 'train' && !done && !partial && date < today };
  });
}
export function lastSessionForDay(d: AppData, dayId: string): Session | undefined { return finishedSessions(d).filter(s => s.planDayId === dayId).sort((a, b) => b.startedAt - a.startedAt)[0]; }
export function lastSessionOverall(d: AppData): Session | undefined { return finishedSessions(d).sort((a, b) => b.startedAt - a.startedAt)[0]; }
export function muscleNextPlanned(d: AppData, today: DateKey): Map<MuscleId, DateKey> {
  const m = new Map<MuscleId, DateKey>(); const exMap = new Map(d.exercises.map(e => [e.id, e]));
  for (let i = 0; i <= 7; i++) { const date = addDays(today, i); const pd = planDayForDate(d, date); if (!pd || pd.type !== 'train') continue; if (i === 0 && finishedSessions(d).some(s => s.date === date && s.status === 'completed')) continue;
    for (const pe of d.planExercises.filter(p => p.dayId === pd.id)) exMap.get(pe.exerciseId)?.primary.forEach(mu => { if (!m.has(mu)) m.set(mu, date); }); }
  return m;
}
export function daysSince(date: DateKey | undefined, today: DateKey) { return date ? diffDays(today, date) : null; }

/** Zusätzliche/ersetzte Übung innerhalb einer laufenden Einheit aufbauen (inkl. Empfehlung für genau dieses Gerät). */
export function buildSessionExercise(d: AppData, ex: Exercise, base: { sets: number; repMin: number; repMax: number; restSec: number }, today: DateKey, order: number, id: string, rir: string, replacedFrom?: string): SessionExercise {
  const pe = { id: 'tmp', dayId: '', exerciseId: ex.id, order, sets: base.sets, repMin: base.repMin, repMax: base.repMax, restSec: base.restSec };
  const item = { pe, ex, sets: base.sets }; const s = toSessionExercise(item, progressionFor(d, item, today), order, rir, id); s.replacedFrom = replacedFrom; return s;
}
export function lastResultFor(d: AppData, se: { exerciseId: string; machineKey: string; repMin: number; repMax: number }): { date: DateKey; sets: { weight: number; reps: number }[] } | null {
  const { main } = histFor(d, se.exerciseId, se.repMin, se.repMax, se.machineKey); const h = main[main.length - 1]; if (!h) return null;
  return { date: h.date, sets: workSets(h.sets).map(s => ({ weight: s.weight, reps: s.reps })) };
}
