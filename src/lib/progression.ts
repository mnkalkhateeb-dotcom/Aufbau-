/**
 * Double Progression je Übung (und je Gerät + Wiederholungsbereich).
 * Aufwärm- und Dropsätze werden nie berücksichtigt. Gewichte werden nur in Schritten des Geräts empfohlen.
 */
import type { DateKey, LoadMode, LoggedSet } from '../data/types';
import { diffDays } from './dates';
import { clamp, fmtLoad, median, round } from './units';

export interface HistSession { date: DateKey; sets: LoggedSet[]; plannedSets: number; techniqueOk: boolean; pain: boolean; repMin: number; repMax: number; machineKey: string; aborted?: boolean }
export interface ProgInput {
  repMin: number; repMax: number; plannedSets: number; step: number; stack?: number[]; loadMode: LoadMode;
  history: HistSession[];            // gleiches Gerät + gleicher Wiederholungsbereich, ältestes zuerst
  hint?: { weight: number; reps: number; date: DateKey; label: string }; // anderes Gerät / anderer Bereich: nur Orientierung
  targetRir?: string; painToday?: boolean; poorRecovery?: boolean; bodyKg?: number; barKg?: number;
}
export type ProgKind = 'first' | 'increase' | 'hold' | 'reduce' | 'ease';
export interface ProgRec {
  kind: ProgKind; weight?: number; lastWeight?: number; repTargets: number[]; headline: string; reason: string;
  flags: { stagnation: boolean; drop: boolean; pain: boolean; poorTechnique: boolean };
  last?: { weight: number; reps: number[] };
}

export function effectiveLoad(mode: LoadMode, w: number, bodyKg = 0, barKg = 0): number {
  switch (mode) {
    case 'perSide': return w * 2 + barKg;
    case 'assisted': return Math.max(0, bodyKg - w);
    case 'bodyweight': return bodyKg + w;
    default: return w;
  }
}
export const est1RM = (load: number, reps: number) => (reps <= 0 ? 0 : load * (1 + Math.min(reps, 20) / 30));

export function nextWeight(w: number, step: number, stack: number[] | undefined, dir: 1 | -1 = 1): number {
  const st = stack && stack.length ? [...stack].sort((a, b) => a - b) : undefined;
  if (st) {
    if (dir === 1) { const n = st.find(x => x > w + 1e-9); return n ?? round(w + step, 2); }
    const lower = [...st].reverse().find(x => x < w - 1e-9); return lower ?? Math.max(0, round(w - step, 2));
  }
  return Math.max(0, round(w + dir * step, 2));
}
/** Für unterstützte Übungen (Gegengewicht): weniger Unterstützung = Fortschritt. */
export const progressDir = (mode: LoadMode): 1 | -1 => (mode === 'assisted' ? -1 : 1);

export const workSets = (s: LoggedSet[]) => s.filter(x => x.type === 'work' && x.done && x.reps > 0);

/** Arbeitsgewicht einer Einheit: häufigstes Gewicht der Arbeitssätze (bei Gleichstand das höchste). */
export function workingWeight(sets: LoggedSet[]): number | null {
  const w = workSets(sets); if (!w.length) return null;
  const count = new Map<number, number>(); w.forEach(x => count.set(x.weight, (count.get(x.weight) ?? 0) + 1));
  let best = w[0].weight, bc = 0; for (const [k, c] of count) if (c > bc || (c === bc && k > best)) { best = k; bc = c; }
  return best;
}
const sessionScore = (h: HistSession, mode: LoadMode, body?: number, bar?: number) => Math.max(0, ...workSets(h.sets).map(s => est1RM(effectiveLoad(mode, s.weight, body, bar), s.reps)));

export function recommend(inp: ProgInput): ProgRec {
  const { repMin: lo, repMax: hi, plannedSets: planned, step, stack, loadMode } = inp;
  const dir = progressDir(loadMode);
  const flags = { stagnation: false, drop: false, pain: false, poorTechnique: false };
  const hist = inp.history.filter(h => workSets(h.sets).length > 0);
  if (!hist.length) {
    if (inp.hint) return { kind: 'first', repTargets: Array(planned).fill(lo), flags, headline: 'Erstes Mal in diesem Setup', reason: `${inp.hint.label}: ${fmtLoad(inp.hint.weight)} × ${inp.hint.reps} (${inp.hint.date}). Das ist nur eine Orientierung – Geräte und Wiederholungsbereiche sind nicht direkt vergleichbar. Wähle ein Gewicht, mit dem du ${lo}–${lo + 2} saubere Wiederholungen schaffst und noch 2–3 in Reserve hättest.` };
    return { kind: 'first', repTargets: Array(planned).fill(lo), flags, headline: 'Gewicht finden', reason: `Noch keine Daten zu dieser Übung. Taste dich heran: Wähle ein Gewicht, mit dem du ${lo}–${lo + 2} saubere Wiederholungen schaffst und noch ${inp.targetRir ?? '2–3'} Wiederholungen in Reserve hättest. Danach übernehme ich die Planung.` };
  }
  const last = hist[hist.length - 1]; const prev = hist.length > 1 ? hist[hist.length - 2] : undefined;
  const W = workingWeight(last.sets)!;
  const atW = workSets(last.sets).filter(s => s.weight === W);
  const reps = atW.map(s => s.reps);
  const required = Math.max(1, last.plannedSets || planned);
  const rirs = atW.map(s => s.rir).filter((x): x is number => typeof x === 'number');
  const avgRir = rirs.length ? rirs.reduce((a, b) => a + b, 0) / rirs.length : null;
  flags.pain = last.pain || !!inp.painToday; flags.poorTechnique = !last.techniqueOk;
  const lastInfo = { weight: W, reps };
  const lastTxt = `${fmtLoad(W)} × ${reps.join(' / ')}`;

  // Leistungsabfall
  if (prev) {
    const pw = workingWeight(prev.sets)!;
    const a = sessionScore(last, loadMode, inp.bodyKg, inp.barKg), b = sessionScore(prev, loadMode, inp.bodyKg, inp.barKg);
    if (b > 0 && a < b * 0.93 && pw === W) flags.drop = true;
  }
  // Stagnation: mind. 3 Einheiten über ≥ 14 Tage ohne neue Bestleistung (≥ +1 %)
  if (hist.length >= 3) {
    const lastN = hist.slice(-3); const span = diffDays(lastN[2].date, lastN[0].date);
    const earlierBest = Math.max(0, ...hist.slice(0, -3).map(h => sessionScore(h, loadMode, inp.bodyKg, inp.barKg)));
    const scores = lastN.map(h => sessionScore(h, loadMode, inp.bodyKg, inp.barKg));
    const ref = Math.max(earlierBest, scores[0]);
    if (span >= 14 && scores[1] <= ref * 1.01 && scores[2] <= ref * 1.01) flags.stagnation = true;
  }
  const belowMin = (h: HistSession) => { const w = workSets(h.sets); return w.length > 0 && w.filter(s => s.reps < lo).length >= Math.ceil(w.length / 2); };
  const allTop = atW.length >= required && atW.slice(0, required).every(s => s.reps >= hi);
  const halfTop = atW.length >= 2 && atW.filter(s => s.reps >= hi).length >= Math.ceil(atW.length / 2);
  const nxtUp = nextWeight(W, step, stack, dir), nxtDown = nextWeight(W, step, stack, (dir * -1) as 1 | -1);
  const holdTargets = (): number[] => Array.from({ length: planned }, (_, i) => { const l = reps[Math.min(i, reps.length - 1)] ?? lo; return Math.min(hi, l < hi ? l + 1 : l); });

  // Schmerzen → niemals steigern
  if (flags.pain) return { kind: 'hold', weight: W, lastWeight: W, repTargets: holdTargets(), flags, last: lastInfo, headline: `Gewicht halten: ${fmtLoad(W)}`, reason: `Beim letzten Mal (${lastTxt}) wurden Beschwerden gemeldet. Ich empfehle keine Steigerung. Bleibe im schmerzfreien Bereich, reduziere bei Bedarf das Gewicht oder ersetze die Übung. Bei anhaltenden Schmerzen ärztlich abklären lassen.` };
  // zu schwer (wiederholt Minimum unterschritten)
  if (belowMin(last) && ((prev && belowMin(prev) && workingWeight(prev.sets) === W) || (hist.length === 1 && reps.reduce((a, b) => a + b, 0) / reps.length <= lo - 3))) {
    return { kind: 'reduce', weight: nxtDown, lastWeight: W, repTargets: Array(planned).fill(Math.min(hi, lo + 2)), flags, last: lastInfo, headline: `Gewicht reduzieren: ${fmtLoad(nxtDown)}`, reason: `Du hast ${fmtLoad(W)} ${hist.length > 1 ? 'mehrfach' : ''} mit weniger als ${lo} Wiederholungen bewegt (${lastTxt}). Das Gewicht ist aktuell zu hoch für den Bereich ${lo}–${hi}. Gehe eine Stufe herunter (${fmtLoad(nxtDown)}) und baue dich sauber wieder auf.` };
  }
  if (flags.poorTechnique) return { kind: 'hold', weight: W, lastWeight: W, repTargets: holdTargets(), flags, last: lastInfo, headline: `Technik festigen bei ${fmtLoad(W)}`, reason: `Beim letzten Training (${lastTxt}) war die Technik nicht sauber. Ich steigere erst, wenn alle Wiederholungen kontrolliert gelingen.` };
  if (flags.drop) return { kind: 'hold', weight: W, lastWeight: W, repTargets: holdTargets(), flags, last: lastInfo, headline: `Gewicht halten: ${fmtLoad(W)}`, reason: `Deine Leistung ist gegenüber dem vorherigen Training abgefallen (${lastTxt}). Prüfe Schlaf, Kalorien und Stress, bevor du das Gewicht änderst.` };
  // Steigerung: alle Sätze an der Obergrenze, ausreichend RIR
  if (allTop && (avgRir === null || avgRir >= 1)) {
    const e = Math.max(...atW.map(s => est1RM(effectiveLoad(loadMode, W, inp.bodyKg, inp.barKg), s.reps)));
    const eNew = effectiveLoad(loadMode, nxtUp, inp.bodyKg, inp.barKg);
    const expected = eNew > 0 ? clamp(Math.round((e / eNew - 1) * 30), lo - 1, hi) : lo;
    const tgt = Math.max(lo, expected);
    return { kind: 'increase', weight: nxtUp, lastWeight: W, repTargets: Array(planned).fill(tgt), flags, last: lastInfo, headline: `Steigern auf ${fmtLoad(nxtUp)}`, reason: `Du hast beim letzten Training ${required === 1 ? 'den Satz' : `alle ${required} Sätze`} mit ${hi} oder mehr Wiederholungen geschafft (${lastTxt})${avgRir !== null ? ` bei durchschnittlich ${fmt1(avgRir)} Wiederholungen Reserve` : ''}. ${dir === 1 ? `Erhöhe heute von ${fmtLoad(W)} auf ${fmtLoad(nxtUp)} kg` : `Reduziere die Unterstützung von ${fmtLoad(W)} auf ${fmtLoad(nxtUp)}`} – Ziel: mindestens ${tgt} saubere Wiederholungen.` };
  }
  if (allTop && avgRir !== null && avgRir < 1) return { kind: 'hold', weight: W, lastWeight: W, repTargets: Array(planned).fill(hi), flags, last: lastInfo, headline: `Gewicht halten: ${fmtLoad(W)}`, reason: `Obergrenze erreicht (${lastTxt}), aber ohne Wiederholungen in Reserve (RIR ${fmt1(avgRir)}). Wiederhole das Gewicht einmal mit 1–2 Wiederholungen Reserve, dann steigern wir sicher.` };
  // zu leicht → frühere Anpassung
  if (halfTop && avgRir !== null && avgRir >= 3.5 && (inp.targetRir ? true : true)) {
    return { kind: 'ease', weight: nxtUp, lastWeight: W, repTargets: Array(planned).fill(lo + 2), flags, last: lastInfo, headline: `Etwas schwerer: ${fmtLoad(nxtUp)}`, reason: `Das Gewicht war deutlich zu leicht (${lastTxt}, RIR ${fmt1(avgRir)}). Ich ermögliche eine frühere Steigerung auf ${fmtLoad(nxtUp)}.` };
  }
  const t = holdTargets();
  const stagn = flags.stagnation ? ' Dein Fortschritt stagniert seit mehreren Wochen – siehe mögliche Ursachen im Coach.' : '';
  return { kind: 'hold', weight: W, lastWeight: W, repTargets: t, flags, last: lastInfo, headline: `Gewicht halten: ${fmtLoad(W)}`, reason: `Letztes Training: ${lastTxt}. Noch nicht alle Sätze erreichen ${hi} Wiederholungen – bleibe bei ${fmtLoad(W)} und versuche heute ${t.join(' / ')}.${stagn}` };
}
const fmt1 = (n: number) => String(round(n, 1)).replace('.', ',');

/** Persönliche Bestleistungen */
export function bestSets(hist: HistSession[], mode: LoadMode, body = 0, bar = 0) {
  let e1 = 0, heavy = 0;
  for (const h of hist) for (const s of workSets(h.sets)) { const l = effectiveLoad(mode, s.weight, body, bar); e1 = Math.max(e1, est1RM(l, s.reps)); if (s.reps >= h.repMin) heavy = Math.max(heavy, mode === 'assisted' ? 0 : s.weight); }
  return { e1rm: e1, heaviest: heavy };
}
export function volumeOf(sets: LoggedSet[], mode: LoadMode, body = 0, bar = 0): number {
  return workSets(sets).reduce((s, x) => s + effectiveLoad(mode, x.weight, body, bar) * x.reps, 0) + sets.filter(x => x.type === 'drop' && x.done).reduce((s, x) => s + effectiveLoad(mode, x.weight, body, bar) * x.reps, 0);
}
export const medianReps = (sets: LoggedSet[]) => median(workSets(sets).map(s => s.reps));
