import type { DateKey, LoggedSet, TargetEntry } from '../src/data/types';
import { addDays, range } from '../src/lib/dates';
import { DEFAULT_RULES, DayNutri, EvalInput } from '../src/lib/calorieAdjust';
import type { WPoint } from '../src/lib/trend';

export const TODAY: DateKey = '2026-12-06';
export const T0: TargetEntry = { id: 't0', effectiveFrom: '1970-01-01', kcal: 2800, protein: 140, carbs: 380, fat: 80, reason: 'start', source: 'start', createdAt: 0 };
/** deterministische kleine "Tagesschwankung" */
const noise = (i: number) => [0.12, -0.15, 0.05, -0.08, 0.18, -0.1, 0.02][i % 7];
export function linearWeights(end: DateKey, days: number, startKg: number, perWeek: number, noiseAmp = 1): WPoint[] {
  return range(addDays(end, -(days - 1)), end).map((date, i) => ({ date, kg: Math.round((startKg + (perWeek / 7) * i + noise(i) * noiseAmp) * 10) / 10 }));
}
export function nutritionDays(end: DateKey, days: number, kcal: number, carbs = 380): Map<DateKey, DayNutri> {
  const m = new Map<DateKey, DayNutri>();
  for (const date of range(addDays(end, -(days - 1)), end)) m.set(date, { date, kcal, carbs, salt: 5, entries: 4, complete: true });
  return m;
}
export function baseInput(over: Partial<EvalInput> = {}): EvalInput {
  return { today: TODAY, phase: 'bulk', weights: linearWeights(TODAY, 28, 65, 0.3), days: nutritionDays(TODAY, 28, 2800), targets: [T0], rules: DEFAULT_RULES, gainPctMin: 0.25, gainPctMax: 0.5, ...over };
}
export const mkSets = (weight: number, reps: number[], rir?: number, type: LoggedSet['type'] = 'work'): LoggedSet[] => reps.map((r, i) => ({ id: `${weight}-${i}-${type}`, type, weight, reps: r, rir, done: true }));
