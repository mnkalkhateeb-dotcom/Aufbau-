/** Datenmodell der schlanken AUFBAU-Version: eigener Plan + eingetragene Trainings. */
export type DateKey = string; // "YYYY-MM-DD", lokale Zeit

export interface PlanExercise {
  id: string;
  name: string;
  sets: number;      // geplante Arbeitssätze
  repMin: number;    // Wiederholungsbereich unten
  repMax: number;    // Wiederholungsbereich oben
  step: number;      // kleinste Gewichtssteigerung in kg (z. B. 2,5)
}
export interface PlanDay { id: string; name: string; exercises: PlanExercise[] }

export interface SetLog { weight: number | null; reps: number | null }
export interface ExerciseLog { exerciseId: string; name: string; sets: SetLog[] }
export interface Workout { id: string; date: DateKey; dayId: string; dayName: string; exercises: ExerciseLog[]; updatedAt: number }

export interface AppState { version: 1; days: PlanDay[]; workouts: Workout[] }

export const emptyState = (): AppState => ({ version: 1, days: [], workouts: [] });

export const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

export function dateKey(d = new Date()): DateKey {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function fmtDate(k: DateKey): string {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
}
export const daysBetween = (a: DateKey, b: DateKey) => {
  const t = (k: DateKey) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(b) - t(a)) / 86400000);
};

export const newExercise = (name = ''): PlanExercise => ({ id: uid(), name, sets: 3, repMin: 8, repMax: 12, step: 2.5 });

/** Gültige Sätze: Gewicht und Wiederholungen eingetragen. */
export const doneSets = (sets: SetLog[]) => sets.filter((s): s is { weight: number; reps: number } => s.weight != null && s.reps != null && s.reps > 0);

/** Alle bisherigen Einheiten einer Übung, älteste zuerst. `beforeWorkoutId` schließt das gerade offene Training aus. */
export function exerciseHistory(state: AppState, exerciseId: string, opts: { exclude?: string; before?: DateKey } = {}) {
  return state.workouts
    .filter(w => w.id !== opts.exclude && (!opts.before || w.date <= opts.before))
    .flatMap(w => w.exercises.filter(e => e.exerciseId === exerciseId).map(e => ({ date: w.date, sets: doneSets(e.sets), workoutId: w.id })))
    .filter(h => h.sets.length > 0)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Prüft eine importierte Sicherung grob und gibt einen sauberen Zustand zurück. */
export function parseBackup(text: string): AppState {
  const raw = JSON.parse(text);
  if (!raw || raw.version !== 1 || !Array.isArray(raw.days) || !Array.isArray(raw.workouts)) throw new Error('Das ist keine AUFBAU-Sicherung.');
  return { version: 1, days: raw.days, workouts: raw.workouts };
}
