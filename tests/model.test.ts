import { beforeEach, describe, expect, it } from 'vitest';
import { exerciseHistory, parseBackup } from '../src/data/model';
import { addDay, saveExercise, setSet, findWorkout } from '../src/data/actions';
import { getState, setState } from '../src/data/store';
import { emptyState, newExercise } from '../src/data/model';

beforeEach(() => setState(emptyState()));

describe('Eintragen', () => {
  it('erstes Eintragen legt das Training an, nur vollständige Sätze zählen', () => {
    const day = addDay('Push'); const ex = { ...newExercise('Bankdrücken'), id: 'bank' }; saveExercise(day, ex);
    setSet('2026-12-10', day, 'bank', 0, { weight: 60 });
    setSet('2026-12-10', day, 'bank', 0, { reps: 10 });
    setSet('2026-12-10', day, 'bank', 1, { weight: 60 });
    const w = findWorkout(getState(), '2026-12-10', day)!;
    expect(getState().workouts).toHaveLength(1); expect(w.exercises[0].sets).toHaveLength(2);
    expect(exerciseHistory(getState(), 'bank')[0].sets).toEqual([{ weight: 60, reps: 10 }]);
  });
  it('Verlauf schließt das gerade offene Training aus', () => {
    const day = addDay('Push'); saveExercise(day, { ...newExercise('Bank'), id: 'b' });
    setSet('2026-12-01', day, 'b', 0, { weight: 50, reps: 12 });
    setSet('2026-12-05', day, 'b', 0, { weight: 52.5, reps: 8 });
    const open = findWorkout(getState(), '2026-12-05', day)!;
    const h = exerciseHistory(getState(), 'b', { exclude: open.id, before: '2026-12-05' });
    expect(h.map(x => x.date)).toEqual(['2026-12-01']);
  });
});

describe('Sicherung', () => {
  it('liest eine gültige Sicherung und lehnt Fremdes ab', () => {
    expect(parseBackup(JSON.stringify({ version: 1, days: [], workouts: [] })).days).toEqual([]);
    expect(() => parseBackup('{"foo":1}')).toThrow();
  });
});
