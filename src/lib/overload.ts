/**
 * Progressive Overload nach dem Prinzip der Doppelprogression:
 * 1. Im Wiederholungsbereich bleiben und pro Training Wiederholungen dazugewinnen.
 * 2. Schaffst du in ALLEN geplanten Sätzen das obere Ende, steigt das Gewicht um eine Stufe.
 * 3. Bleibst du zweimal hintereinander mit demselben Gewicht unter dem Bereich, geht es etwa 10 % runter.
 */
import type { DateKey, PlanExercise } from '../data/model';
import { daysBetween } from '../data/model';

export interface DoneSet { weight: number; reps: number }
export interface HistEntry { date: DateKey; sets: DoneSet[] }
export type RecKind = 'first' | 'increase' | 'reps' | 'reduce';
export interface Recommendation { kind: RecKind; weight: number | null; reps: number[]; headline: string; reason: string }

const roundDown = (w: number, step: number) => Math.max(0, Math.floor(w / step + 1e-9) * step);
const r2 = (n: number) => Math.round(n * 100) / 100;
const kg = (n: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(n) + ' kg';

/** Arbeitsgewicht einer Einheit: das Gewicht der meisten Sätze, bei Gleichstand das höhere. */
export function workingWeight(sets: DoneSet[]): number | null {
  if (!sets.length) return null;
  const c = new Map<number, number>(); sets.forEach(s => c.set(s.weight, (c.get(s.weight) ?? 0) + 1));
  let best = sets[0].weight, n = 0; for (const [w, k] of c) if (k > n || (k === n && w > best)) { best = w; n = k; }
  return best;
}
/** Geschätztes Maximalgewicht für 1 Wiederholung (Epley-Formel). */
export const est1RM = (w: number, reps: number) => w * (1 + Math.min(reps, 15) / 30);
export const bestE1RM = (sets: DoneSet[]) => Math.max(0, ...sets.map(s => est1RM(s.weight, s.reps)));

export function recommend(ex: Pick<PlanExercise, 'sets' | 'repMin' | 'repMax' | 'step'>, history: HistEntry[]): Recommendation {
  const { sets: planned, repMin: lo, repMax: hi } = ex; const step = ex.step > 0 ? ex.step : 2.5;
  const hist = history.filter(h => h.sets.length);
  if (!hist.length) return { kind: 'first', weight: null, reps: Array(planned).fill(lo), headline: 'Startgewicht finden', reason: `Noch keine Daten. Wähle ein Gewicht, mit dem du ${lo}–${hi} saubere Wiederholungen schaffst. Ab dem nächsten Training rechne ich für dich.` };
  const last = hist[hist.length - 1]; const W = workingWeight(last.sets)!;
  const atW = last.sets.filter(s => s.weight === W).map(s => s.reps);

  if (atW.length >= planned && atW.slice(0, planned).every(r => r >= hi)) {
    const next = r2(W + step);
    return { kind: 'increase', weight: next, reps: Array(planned).fill(lo), headline: `Steigern auf ${kg(next)}`, reason: `Letztes Mal hast du mit ${kg(W)} in allen ${planned} Sätzen ${hi} oder mehr Wiederholungen geschafft. Zeit für mehr Gewicht: ${kg(next)}, Ziel mindestens ${lo} Wiederholungen pro Satz.` };
  }
  const failed = (h: HistEntry, w: number) => { const r = h.sets.filter(s => s.weight === w).map(s => s.reps); return r.length > 0 && r.some(x => x < lo); };
  const prev = hist.length > 1 ? hist[hist.length - 2] : undefined;
  if (failed(last, W) && prev && workingWeight(prev.sets) === W && failed(prev, W)) {
    const next = r2(Math.max(0, Math.min(Math.round(W * 0.9 / step) * step, W - step)));
    return { kind: 'reduce', weight: next, reps: Array(planned).fill(lo), headline: `Kurz runter auf ${kg(next)}`, reason: `Zweimal hintereinander mit ${kg(W)} unter ${lo} Wiederholungen. Mit etwa 10 % weniger baust du wieder sauber auf und kommst danach stärker zurück.` };
  }
  const reps = Array.from({ length: planned }, (_, i) => Math.min(hi, Math.max(lo, (atW[i] ?? lo - 1) + 1)));
  return { kind: 'reps', weight: W, reps, headline: `Bei ${kg(W)} bleiben, mehr Wiederholungen`, reason: `Letztes Mal: ${kg(W)} × ${atW.join(' / ')}. Ziel heute: je Satz eine Wiederholung mehr. Wenn du in allen Sätzen ${hi} schaffst, steigt das Gewicht.` };
}

export interface Forecast { weeks: number; weight: number; perWeek: number }
/**
 * Prognose aus deinem bisherigen Verlauf: lineare Entwicklung der geschätzten Maximalkraft
 * (letzte 8 Wochen) und daraus das Arbeitsgewicht für das untere Ende des Wiederholungsbereichs.
 * Braucht mindestens 2 Trainings, die mindestens 7 Tage auseinanderliegen.
 */
export function forecast(ex: Pick<PlanExercise, 'repMin' | 'step'>, history: HistEntry[], weeks = 4): Forecast | null {
  const hist = history.filter(h => h.sets.length); if (hist.length < 2) return null;
  const end = hist[hist.length - 1].date; const recent = hist.filter(h => daysBetween(h.date, end) <= 56);
  if (recent.length < 2 || daysBetween(recent[0].date, end) < 7) return null;
  const pts = recent.map(h => ({ x: daysBetween(recent[0].date, h.date), y: bestE1RM(h.sets) }));
  const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length, my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0); if (sxx === 0) return null;
  const slope = Math.max(0, pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / sxx); // kg 1RM pro Tag, nie negativ prognostizieren
  const nowRM = my + slope * (pts[pts.length - 1].x - mx);
  const futureRM = nowRM + slope * weeks * 7;
  const step = ex.step > 0 ? ex.step : 2.5;
  const toWork = (rm: number) => roundDown(rm / (1 + ex.repMin / 30), step);
  return { weeks, weight: r2(toWork(futureRM)), perWeek: r2(slope * 7 / (1 + ex.repMin / 30)) };
}
