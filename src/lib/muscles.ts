/** Wochenvolumen je Muskelgruppe (direkt 1,0 / indirekt 0,5 – Schätzung) und Erholungsstatus (Orientierung, keine Messung). */
import type { CheckIn, DateKey, MuscleId, Session } from '../data/types';
import { addDays, diffDays } from './dates';
import { MUSCLES } from '../data/exercises';
import { workSets } from './progression';

export interface MuscleStat {
  id: MuscleId; direct: number; indirect: number; weighted: number; lastTrained?: DateKey; nextPlanned?: DateKey;
  hoursSince?: number; recovery: number | null; soreness: number | null; status: 'untrained' | 'fatigued' | 'recovering' | 'ready';
}
export const WEEKLY_TARGET: Record<'beginner' | 'intermediate' | 'advanced', [number, number]> = { beginner: [6, 12], intermediate: [10, 16], advanced: [12, 20] };

export function muscleStats(sessions: Session[], today: DateKey, nowTs: number, checkins: CheckIn[], planNext: Map<MuscleId, DateKey>): Map<MuscleId, MuscleStat> {
  const from = addDays(today, -6);
  const out = new Map<MuscleId, MuscleStat>();
  for (const m of MUSCLES) out.set(m.id, { id: m.id, direct: 0, indirect: 0, weighted: 0, recovery: null, soreness: null, status: 'untrained', nextPlanned: planNext.get(m.id) });
  const lastSets = new Map<MuscleId, { ts: number; date: DateKey; sets: number }>();
  for (const s of sessions) {
    if (s.status === 'active') continue;
    for (const ex of s.exercises) {
      const n = workSets(ex.sets).length; if (!n) continue;
      const ts = s.endedAt ?? s.startedAt;
      const bump = (m: MuscleId, w: number) => {
        const st = out.get(m)!;
        if (s.date >= from && s.date <= today) { if (w === 1) st.direct += n; else st.indirect += n; st.weighted += n * w; }
        const prev = lastSets.get(m);
        if (!prev || ts > prev.ts) lastSets.set(m, { ts, date: s.date, sets: n * w });
        else if (prev.date === s.date) prev.sets += n * w;
      };
      ex.primary.forEach(m => bump(m, 1)); ex.secondary.forEach(m => bump(m, 0.5));
    }
  }
  const lastCheck = [...checkins].sort((a, b) => b.date.localeCompare(a.date))[0];
  for (const [id, st] of out) {
    const l = lastSets.get(id);
    if (l) {
      st.lastTrained = l.date; st.hoursSince = Math.max(0, (nowTs - sessions.find(s => s.date === l.date && s.status !== 'active')!.startedAt) / 3600000);
      const need = 48 + Math.min(24, Math.max(0, l.sets - 3) * 6);        // 48–72 h je nach Satzzahl
      st.recovery = Math.min(1, st.hoursSince / need);
    }
    if (lastCheck && diffDays(today, lastCheck.date) <= 2 && lastCheck.soreMuscles?.includes(id)) {
      st.soreness = lastCheck.soreness ?? 3;
      if (st.soreness >= 4) st.recovery = Math.min(st.recovery ?? 1, 0.55); else if (st.soreness === 3) st.recovery = Math.min(st.recovery ?? 1, 0.8);
    }
    st.status = st.recovery === null ? 'untrained' : st.recovery < 0.6 ? 'fatigued' : st.recovery < 0.95 ? 'recovering' : 'ready';
  }
  return out;
}
export const recoveryLabel: Record<MuscleStat['status'], string> = { untrained: 'Keine Daten', fatigued: 'Noch belastet', recovering: 'Erholt sich', ready: 'Bereit' };

/** Ganzkörper-Erholungsscore (0–100) aus Check-in, Schlaf und Trainingsabstand – Orientierung, keine Messung. */
export function readiness(c?: CheckIn): { score: number; label: string; factors: string[] } | null {
  if (!c || c.skipped) return null;
  const f: number[] = []; const factors: string[] = [];
  if (c.recovery) { f.push((c.recovery - 1) / 4); factors.push(`Erholung ${c.recovery}/5`); }
  if (c.sleepHours) { f.push(Math.min(1, Math.max(0, (c.sleepHours - 4.5) / 3.5))); factors.push(`Schlaf ${String(c.sleepHours).replace('.', ',')} h`); }
  if (c.sleepQuality) f.push((c.sleepQuality - 1) / 4);
  if (c.energy) { f.push((c.energy - 1) / 4); factors.push(`Energie ${c.energy}/5`); }
  if (c.stress) { f.push(1 - (c.stress - 1) / 4); factors.push(`Stress ${c.stress}/5`); }
  if (c.soreness) { f.push(1 - (c.soreness - 1) / 4); factors.push(`Muskelkater ${c.soreness}/5`); }
  if (!f.length) return null;
  const score = Math.round((f.reduce((a, b) => a + b, 0) / f.length) * 100);
  return { score, label: score >= 70 ? 'Gut erholt' : score >= 45 ? 'Mittel' : 'Wenig erholt', factors };
}
