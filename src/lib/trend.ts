/** Gewichtstrends. Arbeitet ausschließlich auf tatsächlich vorhandenen Messungen – fehlende Tage sind "keine Daten", nie 0. */
import type { DateKey, WeightEntry } from '../data/types';
import { addDays, diffDays } from './dates';
import { mean, median } from './units';

export interface WPoint { date: DateKey; kg: number }
export const toPoints = (w: WeightEntry[]): WPoint[] => [...w].sort((a, b) => a.date.localeCompare(b.date)).map(x => ({ date: x.date, kg: x.kg }));

/** Messungen im Fenster [end-days+1, end] */
export function inWindow(pts: WPoint[], end: DateKey, days: number): WPoint[] {
  const from = addDays(end, -(days - 1));
  return pts.filter(p => p.date >= from && p.date <= end);
}
export function windowAvg(pts: WPoint[], end: DateKey, days: number, minCount = 1): { avg: number; n: number } | null {
  const w = inWindow(pts, end, days);
  if (w.length < minCount || w.length === 0) return null;
  return { avg: mean(w.map(p => p.kg)), n: w.length };
}
/** Gleitender Durchschnitt je Messtag (Fenster 7 Tage, mind. 3 Messwerte, sonst kein Wert). */
export function movingAverageSeries(pts: WPoint[], days = 7, minCount = 3): (WPoint | null)[] {
  return pts.map(p => { const a = windowAvg(pts, p.date, days, minCount); return a ? { date: p.date, kg: a.avg } : null; });
}
export function latest(pts: WPoint[]): WPoint | null { return pts.length ? pts[pts.length - 1] : null; }

/** Ausreißer: weicht stark vom Median der Nachbarn (±3 Tage) ab. */
export function detectOutliers(pts: WPoint[], thresholdKg = 1.5): Set<DateKey> {
  const out = new Set<DateKey>();
  for (const p of pts) {
    const nb = pts.filter(q => q.date !== p.date && Math.abs(diffDays(q.date, p.date)) <= 3).map(q => q.kg);
    if (nb.length >= 3 && Math.abs(p.kg - median(nb)) > thresholdKg) out.add(p.date);
  }
  return out;
}
export const withoutOutliers = (pts: WPoint[], thr = 1.5): WPoint[] => { const o = detectOutliers(pts, thr); return pts.filter(p => !o.has(p.date)); };

/** Lineare Regression über Fenster → kg pro Woche. */
export function regressionSlope(pts: WPoint[], end: DateKey, days: number, minPoints = 5): { perWeek: number; n: number; r2: number; spanDays: number } | null {
  const w = inWindow(pts, end, days);
  if (w.length < minPoints) return null;
  const xs = w.map(p => diffDays(p.date, w[0].date)); const ys = w.map(p => p.kg);
  const span = xs[xs.length - 1] - xs[0]; if (span < Math.min(days, 14) * 0.5) return null;
  const mx = mean(xs), my = mean(ys);
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < xs.length; i++) { sxx += (xs[i] - mx) ** 2; sxy += (xs[i] - mx) * (ys[i] - my); syy += (ys[i] - my) ** 2; }
  if (sxx === 0) return null;
  const slope = sxy / sxx; const r2 = syy === 0 ? 0 : (sxy * sxy) / (sxx * syy);
  return { perWeek: slope * 7, n: w.length, r2, spanDays: span };
}

export interface WeekCompare { curAvg: number; prevAvg: number; curN: number; prevN: number; deltaKg: number; deltaPct: number }
/** Letzte 7 Tage vs. 7 Tage davor (Durchschnittswerte, Basis = aktueller Durchschnitt). */
export function weekCompare(pts: WPoint[], end: DateKey, minPerWeek = 1): WeekCompare | null {
  const cur = windowAvg(pts, end, 7, minPerWeek); const prev = windowAvg(pts, addDays(end, -7), 7, minPerWeek);
  if (!cur || !prev) return null;
  const d = cur.avg - prev.avg;
  return { curAvg: cur.avg, prevAvg: prev.avg, curN: cur.n, prevN: prev.n, deltaKg: d, deltaPct: (d / cur.avg) * 100 };
}
/** Aktuelles Durchschnittsgewicht: 7-Tage-Schnitt, sonst letzte Messung. */
export function currentWeight(pts: WPoint[], today: DateKey): { kg: number; basis: 'avg7' | 'last' } | null {
  const a = windowAvg(pts, today, 7, 3); if (a) return { kg: a.avg, basis: 'avg7' };
  const l = latest(pts.filter(p => p.date <= today)); return l ? { kg: l.kg, basis: 'last' } : null;
}
export interface PeriodTrend { days: number; startAvg: number; endAvg: number; deltaKg: number; deltaPct: number; perWeekKg: number; perWeekPct: number; n: number }
/** Trend über N Tage: Durchschnitt der ersten gegen letzte 7 Tage des Zeitraums (robust gegen Tagesschwankungen). */
export function periodTrend(pts: WPoint[], end: DateKey, days: number): PeriodTrend | null {
  const endA = windowAvg(pts, end, 7, 2); const startEnd = addDays(end, -(days - 7));
  const startA = windowAvg(pts, startEnd, 7, 2);
  if (!endA || !startA) return null;
  const d = endA.avg - startA.avg; const weeks = (days - 7) / 7 || 1;
  return { days, startAvg: startA.avg, endAvg: endA.avg, deltaKg: d, deltaPct: (d / startA.avg) * 100, perWeekKg: d / weeks, perWeekPct: (d / startA.avg) * 100 / weeks, n: inWindow(pts, end, days).length };
}
/** Monatsübersicht: Differenz der Durchschnitte erster/letzter Messwoche je Kalendermonat. */
export function monthlyChange(pts: WPoint[]): { month: string; avg: number; n: number; delta: number | null }[] {
  const groups = new Map<string, WPoint[]>();
  for (const p of pts) { const m = p.date.slice(0, 7); (groups.get(m) ?? groups.set(m, []).get(m)!).push(p); }
  const out: { month: string; avg: number; n: number; delta: number | null }[] = []; let prevAvg: number | null = null;
  for (const m of [...groups.keys()].sort()) { const g = groups.get(m)!; const avg = mean(g.map(x => x.kg)); out.push({ month: m, avg, n: g.length, delta: prevAvg === null ? null : avg - prevAvg }); prevAvg = avg; }
  return out;
}
export function weeklyTargetRange(weightKg: number, minPct: number, maxPct: number) { return { min: (weightKg * minPct) / 100, max: (weightKg * maxPct) / 100 }; }

export interface Forecast { kind: 'ok' | 'reached' | 'unknown'; date?: DateKey; earliest?: DateKey; latest?: DateKey; ratePerWeek?: number; reason?: string }
/** Prognose, wann ein Zielgewicht erreicht wird – aus dem tatsächlichen Trend (letzte 28 Tage). Unverbindliche Schätzung. */
export function forecastGoal(pts: WPoint[], today: DateKey, goalKg: number, band?: { minPct: number; maxPct: number }): Forecast {
  const cur = currentWeight(pts, today);
  if (!cur) return { kind: 'unknown', reason: 'Noch keine Gewichtsdaten.' };
  if (cur.kg >= goalKg) return { kind: 'reached' };
  const reg = regressionSlope(withoutOutliers(pts), today, 28, 8);
  const rate = reg?.perWeek;
  const bandOut = band ? { earliest: addDays(today, Math.ceil(((goalKg - cur.kg) / ((cur.kg * band.maxPct) / 100)) * 7)), latest: addDays(today, Math.ceil(((goalKg - cur.kg) / ((cur.kg * band.minPct) / 100)) * 7)) } : {};
  if (rate === undefined) return { kind: 'unknown', reason: 'Für eine Prognose braucht es mindestens 8 Messungen in den letzten 4 Wochen.', ...bandOut };
  if (rate < 0.05) return { kind: 'unknown', ratePerWeek: rate, reason: 'Der aktuelle Trend ist flach oder fallend – eine Prognose wäre nicht aussagekräftig.', ...bandOut };
  return { kind: 'ok', date: addDays(today, Math.ceil(((goalKg - cur.kg) / rate) * 7)), ratePerWeek: rate, ...bandOut };
}
