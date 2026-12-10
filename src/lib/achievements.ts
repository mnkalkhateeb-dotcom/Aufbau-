import type { AppData } from '../data/appData';
import type { DateKey } from '../data/types';
import { addDays, weekStartOf } from './dates';
import { currentWeight, windowAvg, toPoints } from './trend';
import { findPRs } from './records';
import { finishedSessions, wpoints } from './derive';
import { fmt } from './units';

export interface Milestone { id: string; group: 'training' | 'gewicht' | 'kraft'; title: string; desc: string; unlocked: boolean; pending?: string; progress?: number; detail?: string }

export function evaluateAchievements(d: AppData, today: DateKey): Milestone[] {
  const done = finishedSessions(d).filter(s => s.status === 'completed'); const n = done.length; const out: Milestone[] = [];
  const cnt = (id: string, k: number, title: string) => out.push({ id, group: 'training', title, desc: k === 1 ? 'Dein erstes Training ist geschafft.' : `${k} Trainings abgeschlossen.`, unlocked: n >= k, progress: Math.min(1, n / k), detail: `${Math.min(n, k)} / ${k}` });
  cnt('w1', 1, 'Erstes Training'); cnt('w10', 10, '10 Trainings'); cnt('w30', 30, '30 Trainings'); cnt('w100', 100, '100 Trainings');
  // vollständige Woche: alle geplanten Trainingstage einer Mo–So-Woche abgeschlossen
  const planned = d.planDays.filter(p => p.type === 'train').length; const byWeek = new Map<DateKey, Set<number>>();
  for (const s of done) { const w = weekStartOf(s.date); (byWeek.get(w) ?? byWeek.set(w, new Set()).get(w)!).add(s.weekday); }
  const full = [...byWeek.values()].some(set => planned > 0 && set.size >= planned);
  out.push({ id: 'week', group: 'training', title: 'Erste vollständige Trainingswoche', desc: `Alle ${planned} geplanten Einheiten in einer Woche.`, unlocked: full });
  // Gewicht – bestätigt über 7-Tage-Durchschnitt (mind. 3 Messungen)
  const pts = wpoints(d); const cur = currentWeight(pts, today); const avg = windowAvg(pts, today, 7, 3); const latest = pts[pts.length - 1];
  const start = d.profile.startWeightKg;
  const confirmedMax = (kg: number) => { for (const p of pts) { const a = windowAvg(pts, p.date, 7, 3); if (a && a.avg >= kg) return true; } return false; };
  const wm = (id: string, kg: number, title: string, desc: string) => {
    const ok = confirmedMax(kg); const rawHit = pts.some(p => p.kg >= kg);
    out.push({ id, group: 'gewicht', title, desc, unlocked: ok, pending: !ok && rawHit ? 'Tageswert erreicht – der 7-Tage-Trend bestätigt es noch.' : undefined, progress: Math.max(0, Math.min(1, ((cur?.kg ?? start) - start) / (kg - start))), detail: ok ? undefined : `Noch ${fmt(Math.max(0, kg - (cur?.kg ?? start)), 1)} kg` });
  };
  wm('g1', start + 1, 'Erstes Kilogramm', `1 kg über dem Startgewicht (${fmt(start, 1)} kg).`);
  const gw = [67.5, 70, 72.5, 75].filter(k => k > start); for (const k of gw) wm('g' + k, k, `${fmt(k, 1)} kg erreicht`, k === d.profile.goalWeights.first ? 'Erstes Zielgewicht – bestätigt durch den Trend.' : k === d.profile.goalWeights.second ? 'Zweites Zielgewicht – bestätigt durch den Trend.' : 'Gewichtsmeilenstein, bestätigt durch den 7-Tage-Trend.');
  void avg; void latest; void toPoints;
  const prs = findPRs(d);
  out.push({ id: 'pr1', group: 'kraft', title: 'Erster Kraftrekord', desc: 'Neue Bestleistung bei einer Übung.', unlocked: prs.length >= 1, detail: `${prs.length} Rekorde` });
  out.push({ id: 'pr10', group: 'kraft', title: '10 Kraftrekorde', desc: 'Zehn persönliche Bestleistungen.', unlocked: prs.length >= 10, progress: Math.min(1, prs.length / 10), detail: `${Math.min(prs.length, 10)} / 10` });
  void addDays;
  return out;
}
