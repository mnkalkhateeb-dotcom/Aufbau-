import type { Nutrients, Profile, Settings, DateKey, TargetEntry } from '../data/types';
import { ageOn } from './dates';
import { clamp, round } from './units';

export const KCAL = { protein: 4, carbs: 4, fat: 9 } as const;

/** Mifflin-St.-Jeor. */
export function bmr(p: { sex: 'male' | 'female'; weightKg: number; heightCm: number; age: number }): number {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
}
export function profileAge(p: Pick<Profile, 'birthDate' | 'ageFallback'>, on: DateKey): number {
  return p.birthDate ? ageOn(p.birthDate, on) : p.ageFallback;
}
export function kcalFromMacros(m: { protein: number; carbs: number; fat: number }): number {
  return m.protein * KCAL.protein + m.carbs * KCAL.carbs + m.fat * KCAL.fat;
}

export interface MacroResult { protein: number; fat: number; carbs: number; kcal: number; warnings: string[]; proteinPerKg: number; fatPct: number }
/** Automatische Makroverteilung: Protein (g/kg), Fett (% der kcal oder g/kg), Rest Kohlenhydrate. Verhindert negative/unplausible Werte. */
export function computeMacros(opts: {
  kcal: number; weightKg: number; proteinPerKg: number; fatMode: 'pct' | 'perKg'; fatPct: number; fatPerKg: number;
}): MacroResult {
  const warnings: string[] = [];
  const kcal = Math.max(0, opts.kcal);
  const w = Math.max(30, opts.weightKg);
  const ppk = clamp(opts.proteinPerKg, 1.2, 3.0);
  if (ppk !== opts.proteinPerKg) warnings.push('Protein wurde auf einen plausiblen Bereich (1,2–3,0 g/kg) begrenzt.');
  let protein = Math.round(w * ppk);
  const minFat = Math.round(w * 0.6);          // gesundheitliche Untergrenze ≈ 0,6 g/kg
  let fat = opts.fatMode === 'pct' ? Math.round((kcal * clamp(opts.fatPct, 10, 45) / 100) / KCAL.fat) : Math.round(w * clamp(opts.fatPerKg, 0.4, 2.0));
  if (fat < minFat) { fat = minFat; warnings.push('Fett wurde auf mindestens 0,6 g/kg angehoben.'); }
  let carbs = (kcal - protein * KCAL.protein - fat * KCAL.fat) / KCAL.carbs;
  if (carbs < 0) {
    // zuerst Fett bis zur Untergrenze, dann Protein bis 1,6 g/kg reduzieren
    warnings.push('Das Kalorienziel ist für diese Protein-/Fettvorgabe zu niedrig – Kohlenhydrate wären negativ.');
    fat = minFat; carbs = (kcal - protein * KCAL.protein - fat * KCAL.fat) / KCAL.carbs;
    if (carbs < 0) { protein = Math.round(w * 1.6); carbs = (kcal - protein * KCAL.protein - fat * KCAL.fat) / KCAL.carbs; }
    if (carbs < 0) carbs = 0;
  }
  carbs = Math.round(carbs);
  return { protein, fat, carbs, kcal: Math.round(kcalFromMacros({ protein, carbs, fat })), warnings, proteinPerKg: protein / w, fatPct: kcal ? (fat * 9 * 100) / kcal : 0 };
}

export function sumNutrients(list: Partial<Nutrients>[]): Required<Nutrients> {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, satFat: 0, salt: 0 };
  for (const n of list) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += n[k] ?? 0;
  return t;
}
export function scaleNutrients(per100: Nutrients, amount: number): Nutrients {
  const f = amount / 100; const o: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  (Object.keys(per100) as (keyof Nutrients)[]).forEach(k => { const v = per100[k]; if (v !== undefined) o[k] = round(v * f, k === 'kcal' ? 0 : 1); });
  return o;
}
/** Zielwerte, die für ein Datum galten (nie rückwirkend überschrieben). */
export function targetFor(history: TargetEntry[], date: DateKey): TargetEntry | undefined {
  let best: TargetEntry | undefined;
  for (const t of history) if (t.effectiveFrom <= date && (!best || t.effectiveFrom > best.effectiveFrom || (t.effectiveFrom === best.effectiveFrom && t.createdAt >= best.createdAt))) best = t;
  return best;
}
export function remaining(target: { kcal: number; protein: number; carbs: number; fat: number }, eaten: Nutrients) {
  return { kcal: target.kcal - eaten.kcal, protein: target.protein - eaten.protein, carbs: target.carbs - eaten.carbs, fat: target.fat - eaten.fat };
}
export function macroSettingsFrom(s: Settings) {
  return { proteinPerKg: s.proteinPerKg, fatMode: s.fatMode, fatPct: s.fatPct, fatPerKg: s.fatPerKg };
}
