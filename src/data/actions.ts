import { AppState, PlanDay, PlanExercise, SetLog, Workout, dateKey, uid } from './model';
import { setState } from './store';

/* ── Plan ── */
export const addDay = (name: string) => { const d: PlanDay = { id: uid(), name: name.trim() || 'Neuer Tag', exercises: [] }; setState(s => ({ ...s, days: [...s.days, d] })); return d.id; };
export const updateDay = (id: string, patch: Partial<PlanDay>) => setState(s => ({ ...s, days: s.days.map(d => (d.id === id ? { ...d, ...patch } : d)) }));
export const removeDay = (id: string) => setState(s => ({ ...s, days: s.days.filter(d => d.id !== id) }));
export const moveDay = (id: string, dir: -1 | 1) => setState(s => ({ ...s, days: move(s.days, s.days.findIndex(d => d.id === id), dir) }));

export const saveExercise = (dayId: string, ex: PlanExercise) => setState(s => ({ ...s, days: s.days.map(d => d.id !== dayId ? d : { ...d, exercises: d.exercises.some(e => e.id === ex.id) ? d.exercises.map(e => (e.id === ex.id ? ex : e)) : [...d.exercises, ex] }) }));
export const removeExercise = (dayId: string, exId: string) => setState(s => ({ ...s, days: s.days.map(d => (d.id !== dayId ? d : { ...d, exercises: d.exercises.filter(e => e.id !== exId) })) }));
export const moveExercise = (dayId: string, exId: string, dir: -1 | 1) => setState(s => ({ ...s, days: s.days.map(d => (d.id !== dayId ? d : { ...d, exercises: move(d.exercises, d.exercises.findIndex(e => e.id === exId), dir) })) }));

function move<T>(a: T[], i: number, dir: -1 | 1): T[] { const j = i + dir; if (i < 0 || j < 0 || j >= a.length) return a; const b = [...a]; [b[i], b[j]] = [b[j], b[i]]; return b; }

/* ── Trainings ── */
export const findWorkout = (s: AppState, date: string, dayId: string) => s.workouts.find(w => w.date === date && w.dayId === dayId);

/** Trägt einen Satz ein. Legt das Training für diesen Tag bei der ersten Eingabe automatisch an. */
export function setSet(date: string, dayId: string, exId: string, idx: number, patch: Partial<SetLog>) {
  setState(s => {
    const day = s.days.find(d => d.id === dayId); if (!day) return s;
    const ex = day.exercises.find(e => e.id === exId); if (!ex) return s;
    let w: Workout = findWorkout(s, date, dayId) ?? { id: uid(), date, dayId, dayName: day.name, exercises: [], updatedAt: 0 };
    let el = w.exercises.find(e => e.exerciseId === exId);
    if (!el) { el = { exerciseId: exId, name: ex.name, sets: [] }; w = { ...w, exercises: [...w.exercises, el] }; }
    const sets = [...el.sets]; while (sets.length <= idx) sets.push({ weight: null, reps: null });
    sets[idx] = { ...sets[idx], ...patch };
    const nel = { ...el, name: ex.name, sets };
    w = { ...w, dayName: day.name, exercises: w.exercises.map(e => (e.exerciseId === exId ? nel : e)), updatedAt: Date.now() };
    const exists = s.workouts.some(x => x.id === w.id);
    return { ...s, workouts: exists ? s.workouts.map(x => (x.id === w.id ? w : x)) : [...s.workouts, w] };
  });
}
export const removeWorkout = (id: string) => setState(s => ({ ...s, workouts: s.workouts.filter(w => w.id !== id) }));
export const today = () => dateKey();
