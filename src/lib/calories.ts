/** Kalorien- und Makrobedarf: Grundumsatz nach Mifflin-St.-Jeor × Aktivitätsfaktor, dann Ziel-Zu- oder -Abschlag. */
import type { Profile } from '../data/model';

export const ACTIVITY = [
  { v: 1.2, label: 'Kaum Bewegung (Büro, kein Sport)' },
  { v: 1.375, label: 'Leicht aktiv (1–3 × Training/Woche)' },
  { v: 1.55, label: 'Mäßig aktiv (3–5 × Training/Woche)' },
  { v: 1.725, label: 'Sehr aktiv (6–7 × Training/Woche)' },
  { v: 1.9, label: 'Extrem aktiv (körperliche Arbeit + Training)' },
];
export const GOAL_DELTA: Record<Profile['goal'], number> = { aufbau: 300, halten: 0, definieren: -500 };

export interface CalcResult { bmr: number; tdee: number; kcal: number; protein: number; fat: number; carbs: number; warning?: string }

export function calculate(p: Profile, adjust = 0): CalcResult {
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  const tdee = bmr * p.activity;
  const kcal = Math.max(1200, Math.round((tdee + GOAL_DELTA[p.goal] + adjust) / 10) * 10);
  const protein = Math.round(p.weightKg * p.proteinPerKg);
  let fat = Math.round((kcal * p.fatPct) / 100 / 9);
  const minFat = Math.round(p.weightKg * 0.6); let warning: string | undefined;
  if (fat < minFat) { fat = minFat; warning = 'Fett wurde auf mindestens 0,6 g pro kg Körpergewicht angehoben.'; }
  let carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
  if (carbs < 0) { carbs = 0; warning = 'Für diese Protein- und Fettwerte ist das Kalorienziel zu niedrig.'; }
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, fat, carbs, warning };
}
