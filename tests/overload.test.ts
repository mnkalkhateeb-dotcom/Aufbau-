import { describe, expect, it } from 'vitest';
import { forecast, recommend, workingWeight } from '../src/lib/overload';

const ex = { sets: 3, repMin: 8, repMax: 12, step: 2.5 };
const S = (w: number, ...reps: number[]) => reps.map(r => ({ weight: w, reps: r }));

describe('recommend (Doppelprogression)', () => {
  it('ohne Daten: Startgewicht finden', () => {
    const r = recommend(ex, []);
    expect(r.kind).toBe('first'); expect(r.weight).toBeNull(); expect(r.reps).toEqual([8, 8, 8]);
  });
  it('alle Sätze am oberen Ende → Gewicht steigt um eine Stufe', () => {
    const r = recommend(ex, [{ date: '2026-12-01', sets: S(60, 12, 12, 12) }]);
    expect(r.kind).toBe('increase'); expect(r.weight).toBe(62.5); expect(r.reps).toEqual([8, 8, 8]);
  });
  it('noch nicht oben → gleiches Gewicht, je Satz eine Wiederholung mehr', () => {
    const r = recommend(ex, [{ date: '2026-12-01', sets: S(60, 10, 9, 8) }]);
    expect(r.kind).toBe('reps'); expect(r.weight).toBe(60); expect(r.reps).toEqual([11, 10, 9]);
  });
  it('Wiederholungen werden am oberen Ende gedeckelt', () => {
    const r = recommend(ex, [{ date: '2026-12-01', sets: S(60, 12, 12, 11) }]);
    expect(r.reps).toEqual([12, 12, 12]);
  });
  it('zu wenige Sätze geschafft → kein Steigern', () => {
    const r = recommend(ex, [{ date: '2026-12-01', sets: S(60, 12, 12) }]);
    expect(r.kind).toBe('reps'); expect(r.reps).toEqual([12, 12, 8]);
  });
  it('zweimal unter dem Bereich mit gleichem Gewicht → etwa 10 % runter', () => {
    const r = recommend(ex, [{ date: '2026-12-01', sets: S(80, 7, 6, 6) }, { date: '2026-12-04', sets: S(80, 7, 6, 5) }]);
    expect(r.kind).toBe('reduce'); expect(r.weight).toBe(72.5);
  });
  it('einmal unter dem Bereich → noch halten', () => {
    const r = recommend(ex, [{ date: '2026-12-04', sets: S(80, 7, 6, 5) }]);
    expect(r.kind).toBe('reps'); expect(r.weight).toBe(80); expect(r.reps).toEqual([8, 8, 8]);
  });
  it('Arbeitsgewicht = häufigstes Gewicht, bei Gleichstand das höhere', () => {
    expect(workingWeight([...S(60, 10, 10), ...S(65, 8)])).toBe(60);
    expect(workingWeight([...S(60, 10), ...S(65, 8)])).toBe(65);
  });
  it('kleine Steigerung (1 kg) wird genutzt', () => {
    expect(recommend({ ...ex, step: 1 }, [{ date: '2026-12-01', sets: S(10, 12, 12, 12) }]).weight).toBe(11);
  });
});

describe('forecast', () => {
  it('braucht mindestens zwei Trainings über eine Woche', () => {
    expect(forecast(ex, [{ date: '2026-12-01', sets: S(60, 10) }])).toBeNull();
    expect(forecast(ex, [{ date: '2026-12-01', sets: S(60, 10) }, { date: '2026-12-03', sets: S(62.5, 10) }])).toBeNull();
  });
  it('steigender Verlauf → höheres Gewicht in 4 Wochen, auf die Stufe abgerundet', () => {
    const f = forecast(ex, [
      { date: '2026-11-01', sets: S(60, 8, 8, 8) }, { date: '2026-11-08', sets: S(62.5, 8, 8, 8) },
      { date: '2026-11-15', sets: S(65, 8, 8, 8) }, { date: '2026-11-22', sets: S(67.5, 8, 8, 8) },
    ])!;
    expect(f.weight).toBe(77.5); expect(f.weight % 2.5).toBe(0); expect(f.perWeek).toBeCloseTo(2.5, 1);
  });
  it('fallender Verlauf wird nicht nach unten fortgeschrieben', () => {
    const f = forecast(ex, [{ date: '2026-11-01', sets: S(70, 8) }, { date: '2026-11-15', sets: S(65, 8) }])!;
    expect(f.perWeek).toBe(0); expect(f.weight).toBeLessThanOrEqual(70);
  });
});

import { calculate } from '../src/lib/calories';
describe('Kalorienrechner', () => {
  it('Mifflin-St.-Jeor, Aufbau-Zuschlag und Makros', () => {
    const r = calculate({ sex: 'm', age: 25, heightCm: 180, weightKg: 75, activity: 1.55, goal: 'aufbau', proteinPerKg: 2, fatPct: 25 });
    expect(r.bmr).toBe(1755); // 750 + 1125 − 125 + 5
    expect(r.tdee).toBe(2720);
    expect(r.kcal).toBe(3020);
    expect(r.protein).toBe(150); expect(r.fat).toBe(84);
    expect(r.carbs).toBe(Math.round((3020 - 600 - 756) / 4));
  });
  it('Frauen-Formel und Definieren', () => {
    const r = calculate({ sex: 'w', age: 30, heightCm: 165, weightKg: 60, activity: 1.375, goal: 'definieren', proteinPerKg: 2, fatPct: 30 });
    expect(r.bmr).toBe(1320); expect(r.kcal).toBe(1320);
  });
});
