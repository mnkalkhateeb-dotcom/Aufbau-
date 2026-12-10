import { describe, expect, it } from 'vitest';
import { bmr, computeMacros, kcalFromMacros } from '../src/lib/nutrition';
import { dateKey, addDays, weekdayOf, weekStartOf, ageOn, diffDays } from '../src/lib/dates';
import { fmt, fmtSigned, parseNum, fmtLoad } from '../src/lib/units';
import { detectOutliers, forecastGoal, movingAverageSeries, regressionSlope, weekCompare, windowAvg, currentWeight } from '../src/lib/trend';
import { setsForWeek, weekPlan, programWeek, programDay } from '../src/lib/periodization';
import { linearWeights, TODAY } from './helpers';

describe('Grundumsatz & Kalorien', () => {
  it('Mifflin-St.-Jeor ergibt ≈ 1.635 kcal für Startprofil', () => {
    expect(bmr({ sex: 'male', weightKg: 65, heightCm: 176, age: 24 })).toBe(1635);
  });
  it('Frauenformel (−161)', () => { expect(bmr({ sex: 'female', weightKg: 60, heightCm: 165, age: 30 })).toBe(10 * 60 + 6.25 * 165 - 150 - 161); });
  it('Startmakros 140/380/80 ergeben genau 2.800 kcal', () => { expect(kcalFromMacros({ protein: 140, carbs: 380, fat: 80 })).toBe(2800); });
});
describe('Makroberechnung', () => {
  const base = { proteinPerKg: 2.0, fatMode: 'pct' as const, fatPct: 25, fatPerKg: 1.1 };
  it('2,0 g/kg Protein, 25 % Fett, Rest Kohlenhydrate', () => {
    const m = computeMacros({ kcal: 2800, weightKg: 65, ...base });
    expect(m.protein).toBe(130); expect(m.fat).toBe(78);
    expect(m.carbs).toBe(Math.round((2800 - 130 * 4 - 78 * 9) / 4));
    expect(Math.abs(m.kcal - 2800)).toBeLessThan(6);
  });
  it('Protein-Obergrenze/Untergrenze wird begrenzt', () => {
    expect(computeMacros({ kcal: 2800, weightKg: 65, ...base, proteinPerKg: 5 }).proteinPerKg).toBeLessThanOrEqual(3.01);
    expect(computeMacros({ kcal: 2800, weightKg: 65, ...base, proteinPerKg: 0.5 }).proteinPerKg).toBeGreaterThanOrEqual(1.19);
  });
  it('verhindert negative Kohlenhydrate bei zu niedrigem Kalorienziel', () => {
    const m = computeMacros({ kcal: 900, weightKg: 80, ...base });
    expect(m.carbs).toBeGreaterThanOrEqual(0); expect(m.warnings.length).toBeGreaterThan(0);
  });
  it('Fett in g/kg', () => { const m = computeMacros({ kcal: 3000, weightKg: 70, ...base, fatMode: 'perKg', fatPerKg: 1.0 }); expect(m.fat).toBe(70); });
});
describe('Zahlenformat (Deutsch)', () => {
  it('Komma als Dezimaltrenner', () => { expect(fmt(66.2, 1)).toBe('66,2'); expect(fmtLoad(32.5)).toBe('32,5'); expect(fmtSigned(1.2)).toBe('+1,2'); expect(fmtSigned(-0.4)).toBe('−0,4'); expect(fmtSigned(0)).toBe('0,0'); });
  it('Tausenderpunkt', () => { expect(fmt(2800)).toBe('2.800'); });
  it('Eingaben mit Komma/Punkt', () => { expect(parseNum('66,2')).toBe(66.2); expect(parseNum('66.2')).toBe(66.2); expect(parseNum(' 66,2 kg')).toBe(66.2); expect(parseNum('1.850')).toBe(1850); expect(parseNum('1.850,5')).toBe(1850.5); expect(parseNum('')).toBeNull(); expect(parseNum('abc')).toBeNull(); });
});
describe('Datum & Zeitzone (Europe/Vienna)', () => {
  it('Tageswechsel um Mitternacht lokaler Zeit', () => {
    expect(dateKey(Date.parse('2026-12-05T22:59:00Z'))).toBe('2026-12-05'); // 23:59 MEZ
    expect(dateKey(Date.parse('2026-12-05T23:00:00Z'))).toBe('2026-12-06'); // 00:00 MEZ
    expect(dateKey(Date.parse('2026-07-01T21:59:00Z'))).toBe('2026-07-01'); // 23:59 MESZ
    expect(dateKey(Date.parse('2026-07-01T22:00:00Z'))).toBe('2026-07-02');
  });
  it('Zeitumstellung: Tagesarithmetik bleibt kalendarisch', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29'); expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(diffDays('2026-03-30', '2026-03-28')).toBe(2);
  });
  it('andere Zeitzone', () => { expect(dateKey(Date.parse('2026-12-05T23:00:00Z'), 'America/New_York')).toBe('2026-12-05'); });
  it('Wochentage & Wochenstart', () => { expect(weekdayOf('2026-12-06')).toBe(7); expect(weekStartOf('2026-12-06')).toBe('2026-11-30'); expect(weekdayOf('2026-12-07')).toBe(1); });
  it('Alter aus Geburtsdatum', () => { expect(ageOn('2002-03-15', '2026-03-14')).toBe(23); expect(ageOn('2002-03-15', '2026-03-15')).toBe(24); });
});
describe('Gewichtstrends', () => {
  const pts = linearWeights(TODAY, 28, 65, 0.3);
  it('fehlende Tage zählen nicht als 0', () => {
    const sparse = pts.filter((_, i) => i % 3 === 0); const a = windowAvg(sparse, TODAY, 7, 1)!; expect(a.avg).toBeGreaterThan(60); expect(a.n).toBeLessThan(7);
    expect(windowAvg([], TODAY, 7)).toBeNull();
  });
  it('7-Tage-Vergleich ≈ +0,3 kg/Woche', () => { const c = weekCompare(pts, TODAY, 5)!; expect(c.deltaKg).toBeGreaterThan(0.2); expect(c.deltaKg).toBeLessThan(0.4); expect(c.deltaPct).toBeGreaterThan(0.3); });
  it('Regression ≈ +0,3 kg/Woche', () => { const r = regressionSlope(pts, TODAY, 14, 8)!; expect(r.perWeek).toBeGreaterThan(0.2); expect(r.perWeek).toBeLessThan(0.4); });
  it('Ausreißer erkannt', () => { const p = linearWeights(TODAY, 14, 65, 0.3); p[10] = { ...p[10], kg: p[10].kg + 3 }; expect(detectOutliers(p).has(p[10].date)).toBe(true); expect(detectOutliers(p).size).toBe(1); });
  it('gleitender Durchschnitt braucht mind. 3 Werte', () => { const m = movingAverageSeries(pts.slice(0, 5), 7, 3); expect(m[0]).toBeNull(); expect(m[2]).not.toBeNull(); });
  it('aktuelles Gewicht: Fallback auf letzte Messung', () => { expect(currentWeight([{ date: '2026-12-01', kg: 66 }], TODAY)).toEqual({ kg: 66, basis: 'last' }); expect(currentWeight([], TODAY)).toBeNull(); });
  it('Prognose 70 kg: realistisches Datum, Unsicherheit & Sonderfälle', () => {
    const f = forecastGoal(pts, TODAY, 70, { minPct: 0.25, maxPct: 0.5 }); expect(f.kind).toBe('ok'); expect(f.date! > TODAY).toBe(true); expect(f.earliest! < f.latest!).toBe(true);
    expect(forecastGoal(linearWeights(TODAY, 28, 71, 0.2), TODAY, 70).kind).toBe('reached');
    expect(forecastGoal(linearWeights(TODAY, 28, 65, -0.1), TODAY, 70).kind).toBe('unknown');
    expect(forecastGoal(pts.slice(-3), TODAY, 70).kind).toBe('unknown');
  });
});
describe('Periodisierung (12 Wochen)', () => {
  it('Sätze je Phase', () => {
    expect(setsForWeek(3, 1)).toBe(2); expect(setsForWeek(2, 1)).toBe(1); expect(setsForWeek(3, 3)).toBe(2); expect(setsForWeek(3, 5)).toBe(2); expect(setsForWeek(3, 7)).toBe(3); expect(setsForWeek(3, 9)).toBe(3); expect(setsForWeek(3, 20)).toBe(3);
    expect(setsForWeek(3, 1, false)).toBe(3);
  });
  it('RIR-Ziele', () => { expect(weekPlan(1).rir).toBe('3–4'); expect(weekPlan(3).rir).toBe('2–3'); expect(weekPlan(6).rir).toBe('1–2'); expect(weekPlan(10).label).toMatch(/Progression/); expect(weekPlan(13).block).toBe(2); });
  it('Programmtag/-woche', () => { expect(programDay('2026-11-20', '2026-12-06')).toBe(17); expect(programWeek('2026-11-20', '2026-12-06')).toBe(3); });
});
