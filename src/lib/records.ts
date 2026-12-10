import type { AppData } from '../data/appData';
import type { DateKey } from '../data/types';
import { est1RM, effectiveLoad, workSets } from './progression';
import { finishedSessions } from './derive';

export interface PR { date: DateKey; sessionId: string; exerciseId: string; nameDe: string; kind: 'e1rm' | 'weight'; value: number; weight: number; reps: number }
/** Persönliche Rekorde: bestes geschätztes 1RM bzw. schwerstes Gewicht (mind. untere Wdh-Grenze) je Übung + Gerät. Die erste Einheit zählt nicht als Rekord (keine Vergleichsbasis). */
export function findPRs(d: AppData): PR[] {
  const best = new Map<string, { e1: number; w: number }>(); const out: PR[] = [];
  const sessions = [...finishedSessions(d)].sort((a, b) => a.startedAt - b.startedAt);
  for (const s of sessions) for (const ex of s.exercises) {
    if (ex.skipped) continue; const ws = workSets(ex.sets); if (!ws.length) continue;
    const key = ex.exerciseId + '|' + ex.machineKey; const prev = best.get(key);
    let e1 = 0, bw = 0, bwReps = 0, be1w = 0, be1r = 0;
    for (const x of ws) { const l = effectiveLoad(ex.loadMode, x.weight, s.bodyKg ?? 0, ex.barKg ?? 0); const e = est1RM(l, x.reps); if (e > e1) { e1 = e; be1w = x.weight; be1r = x.reps; } if (x.reps >= ex.repMin && ex.loadMode !== 'assisted' && x.weight > bw) { bw = x.weight; bwReps = x.reps; } }
    if (prev) {
      if (e1 > prev.e1 * 1.005) out.push({ date: s.date, sessionId: s.id, exerciseId: ex.exerciseId, nameDe: ex.nameDe, kind: 'e1rm', value: e1, weight: be1w, reps: be1r });
      else if (bw > prev.w) out.push({ date: s.date, sessionId: s.id, exerciseId: ex.exerciseId, nameDe: ex.nameDe, kind: 'weight', value: bw, weight: bw, reps: bwReps });
    }
    best.set(key, { e1: Math.max(prev?.e1 ?? 0, e1), w: Math.max(prev?.w ?? 0, bw) });
  }
  return out;
}
export function sessionPRs(d: AppData, sessionId: string): PR[] { const s = new Set<string>(); return findPRs(d).filter(p => p.sessionId === sessionId && (s.has(p.exerciseId) ? false : (s.add(p.exerciseId), true))); }
