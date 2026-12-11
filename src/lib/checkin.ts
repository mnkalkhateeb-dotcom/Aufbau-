/**
 * Regelmäßiger Gewichts-Check-in: wann ist er fällig, wie ist der Trend, muss das Kalorienziel angepasst werden?
 * Zielbereiche pro Woche (in % des Körpergewichts):
 *  Aufbau +0,25 bis +0,5 · Halten −0,25 bis +0,25 · Definieren −1,0 bis −0,5
 */
import type { DateKey, Profile, WeighIn } from '../data/model';
import { daysBetween } from '../data/model';

export const RANGES: Record<Profile['goal'], [number, number]> = { aufbau: [0.25, 0.5], halten: [-0.25, 0.25], definieren: [-1.0, -0.5] };
export const MAX_ADJUST = 1000;

export function nextDue(weighIns: WeighIn[], every: number): DateKey | null {
  const last = [...weighIns].sort((a, b) => (a.date < b.date ? -1 : 1)).pop(); if (!last) return null;
  const [y, m, d] = last.date.split('-').map(Number); const n = new Date(y, m - 1, d + every);
  const p = (x: number) => String(x).padStart(2, '0'); return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
}
/** Fällig, wenn noch nie gewogen oder der letzte Check-in mindestens `every` Tage her ist. */
export const isDue = (weighIns: WeighIn[], every: number, today: DateKey) => { const n = nextDue(weighIns, every); return !n || n <= today; };

/** Veränderung in % des Körpergewichts pro Woche zwischen den letzten beiden Check-ins (mindestens 7 Tage Abstand). */
export function weeklyRate(weighIns: WeighIn[]): { pct: number; kgPerWeek: number; days: number; from: WeighIn; to: WeighIn } | null {
  const w = [...weighIns].sort((a, b) => (a.date < b.date ? -1 : 1)); if (w.length < 2) return null;
  const to = w[w.length - 1]; const from = [...w].reverse().find(x => daysBetween(x.date, to.date) >= 7); if (!from) return null;
  const days = daysBetween(from.date, to.date); const kgPerWeek = ((to.kg - from.kg) / days) * 7;
  return { pct: (kgPerWeek / from.kg) * 100, kgPerWeek, days, from, to };
}

export interface Advice { delta: number; reason: string }
const f1 = (n: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(n);

/** Schlägt eine Kalorienänderung vor (0 = passt). Schritte bewusst klein: 100–200 kcal. */
export function advise(goal: Profile['goal'], weighIns: WeighIn[], currentAdjust = 0): Advice {
  const r = weeklyRate(weighIns);
  if (!r) return { delta: 0, reason: 'Für eine Anpassung braucht es zwei Check-ins, die mindestens eine Woche auseinanderliegen. Bis dahin bleibt dein Ziel gleich.' };
  const [lo, hi] = RANGES[goal]; const pct = r.pct;
  const trend = `Du hast in ${r.days} Tagen ${f1(r.to.kg - r.from.kg)} kg verändert, das sind ${f1(r.kgPerWeek)} kg pro Woche (${f1(pct)} %).`;
  const target = `Ziel für ${goal === 'aufbau' ? 'Aufbau' : goal === 'halten' ? 'Halten' : 'Definieren'}: ${f1(lo)} bis ${f1(hi)} % pro Woche.`;
  let delta = 0;
  if (pct < lo) delta = lo - pct >= 0.2 ? 200 : 100;
  else if (pct > hi) delta = pct - hi >= 0.2 ? -200 : -100;
  delta = Math.max(-MAX_ADJUST - currentAdjust, Math.min(MAX_ADJUST - currentAdjust, delta));
  if (delta === 0) return { delta: 0, reason: `${trend} ${target} Das passt, dein Kalorienziel bleibt.` };
  return { delta, reason: `${trend} ${target} ${delta > 0 ? `Zu langsam, deshalb ${delta} kcal mehr pro Tag.` : `Zu schnell, deshalb ${-delta} kcal weniger pro Tag.`}` };
}
