import type { Profile } from '../data/types';
export function goalList(p: Profile): number[] { return [p.goalWeights.first, p.goalWeights.second, p.goalWeights.longTerm].filter((x): x is number => typeof x === 'number' && x > 0); }
/** Nächstes noch nicht erreichtes Ziel (bezogen auf das aktuelle Durchschnittsgewicht). */
export function nextGoal(p: Profile, kg: number): { goal: number; index: number } | null {
  const l = goalList(p); const i = l.findIndex(g => (p.phase === 'cut' ? g < kg : g > kg)); return i < 0 ? null : { goal: l[i], index: i };
}
export const phaseLabel = { bulk: 'Aufbau (Bulk)', maintain: 'Erhaltung', cut: 'Diät (Cut)' } as const;
