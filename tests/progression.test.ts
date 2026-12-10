import { describe, expect, it } from 'vitest';
import { effectiveLoad, est1RM, nextWeight, recommend, workingWeight, HistSession, ProgInput } from '../src/lib/progression';
import { mkSets } from './helpers';

const H = (date: string, sets: HistSession['sets'], over: Partial<HistSession> = {}): HistSession => ({ date, sets, plannedSets: 3, techniqueOk: true, pain: false, repMin: 8, repMax: 12, machineKey: '|', ...over });
const inp = (history: HistSession[], over: Partial<ProgInput> = {}): ProgInput => ({ repMin: 8, repMax: 12, plannedSets: 3, step: 2.5, loadMode: 'pin', history, ...over });

describe('Double Progression', () => {
  it('Beispiel aus dem Auftrag: 30 kg × 10/9/8 → Gewicht halten, mehr Wiederholungen', () => {
    const r = recommend(inp([H('2026-11-01', mkSets(30, [10, 9, 8], 2))]));
    expect(r.kind).toBe('hold'); expect(r.weight).toBe(30); expect(r.repTargets).toEqual([11, 10, 9]);
  });
  it('30 kg × 11/10/9 → weiter halten; × 12/12/12 (RIR 2) → 32,5 kg', () => {
    expect(recommend(inp([H('d', mkSets(30, [11, 10, 9], 2))])).kind).toBe('hold');
    const r = recommend(inp([H('d', mkSets(30, [12, 12, 12], 2))]));
    expect(r.kind).toBe('increase'); expect(r.weight).toBe(32.5); expect(r.reason).toMatch(/32,5/);
  });
  it('Szenario 6: alle Wiederholungsziele erreicht → nächste Gewichtsstufe', () => {
    const r = recommend(inp([H('a', mkSets(30, [10, 9, 8], 2)), H('b', mkSets(30, [12, 12, 13], 3))])); expect(r.weight).toBe(32.5);
  });
  it('Steigerung verlangt ausreichend RIR', () => {
    const r = recommend(inp([H('d', mkSets(30, [12, 12, 12], 0))])); expect(r.kind).toBe('hold'); expect(r.reason).toMatch(/Reserve/);
  });
  it('Aufwärmsätze zählen nicht', () => {
    const sets = [...mkSets(20, [12, 12], 4, 'warmup'), ...mkSets(30, [10, 9, 8], 2)];
    expect(workingWeight(sets)).toBe(30); const r = recommend(inp([H('d', sets)])); expect(r.weight).toBe(30); expect(r.kind).toBe('hold');
  });
  it('Dropsätze zählen nicht', () => {
    const r = recommend(inp([H('d', [...mkSets(30, [12, 12, 12], 2), ...mkSets(20, [15], 0, 'drop')])])); expect(r.weight).toBe(32.5);
  });
  it('Szenario 7: Gewicht zu hoch (wiederholt unter Minimum) → Reduktion', () => {
    const r = recommend(inp([H('a', mkSets(40, [6, 5, 5], 0)), H('b', mkSets(40, [6, 5, 4], 0))])); expect(r.kind).toBe('reduce'); expect(r.weight).toBe(37.5);
  });
  it('einmal unter Minimum → noch halten', () => {
    expect(recommend(inp([H('a', mkSets(30, [10, 9, 8], 2)), H('b', mkSets(30, [7, 7, 6], 1))])).kind).toBe('hold');
  });
  it('Szenario 8: abgebrochenes Training (zu wenige Sätze) → keine Steigerung', () => {
    const r = recommend(inp([H('a', mkSets(30, [12, 12], 2), { aborted: true })])); expect(r.kind).toBe('hold');
  });
  it('schlechte Technik → keine Steigerung', () => { expect(recommend(inp([H('a', mkSets(30, [12, 12, 12], 2), { techniqueOk: false })])).kind).toBe('hold'); });
  it('Schmerzen → keine Steigerung (auch heute gemeldet)', () => {
    expect(recommend(inp([H('a', mkSets(30, [12, 12, 12], 2), { pain: true })])).kind).toBe('hold');
    const r = recommend(inp([H('a', mkSets(30, [12, 12, 12], 2))], { painToday: true })); expect(r.kind).toBe('hold'); expect(r.flags.pain).toBe(true);
  });
  it('Leistungsabfall wird erkannt', () => {
    const r = recommend(inp([H('a', mkSets(30, [12, 11, 10], 2)), H('b', mkSets(30, [9, 8, 7], 2))])); expect(r.flags.drop).toBe(true); expect(r.kind).toBe('hold');
  });
  it('Stagnation nach ≥3 Einheiten über ≥14 Tage', () => {
    const h = [H('2026-11-01', mkSets(30, [10, 9, 8], 2)), H('2026-11-08', mkSets(30, [10, 9, 8], 2)), H('2026-11-18', mkSets(30, [10, 9, 8], 2))];
    expect(recommend(inp(h)).flags.stagnation).toBe(true);
  });
  it('deutlich zu leicht (hoher RIR) → frühere Steigerung', () => {
    const r = recommend(inp([H('a', mkSets(20, [12, 12, 10], 4))])); expect(r.kind).toBe('ease');
  });
  it('erste Einheit: kein erfundenes Gewicht', () => { const r = recommend(inp([])); expect(r.kind).toBe('first'); expect(r.weight).toBeUndefined(); });
  it('anderes Gerät/anderer Bereich: nur Orientierung', () => {
    const r = recommend(inp([], { hint: { weight: 30, reps: 8, date: '2026-11-03', label: 'Anderer Wiederholungsbereich (6–10)' } })); expect(r.weight).toBeUndefined(); expect(r.reason).toMatch(/Orientierung/);
  });
});
describe('Gewichtsstufen & Lademodi', () => {
  it('nächste Stufe', () => { expect(nextWeight(30, 2.5, undefined)).toBe(32.5); expect(nextWeight(30, 2.5, undefined, -1)).toBe(27.5); expect(nextWeight(0, 2.5, undefined, -1)).toBe(0); });
  it('Steckgewicht mit ungleichmäßigen Stufen', () => { const st = [5, 10, 15, 20, 22.5, 25]; expect(nextWeight(20, 2.5, st)).toBe(22.5); expect(nextWeight(25, 2.5, st)).toBe(27.5); expect(nextWeight(20, 2.5, st, -1)).toBe(15); });
  it('effektive Last je Lademodus', () => {
    expect(effectiveLoad('total', 40)).toBe(40); expect(effectiveLoad('perSide', 20, 0, 20)).toBe(60); expect(effectiveLoad('assisted', 30, 70)).toBe(40); expect(effectiveLoad('bodyweight', 10, 70)).toBe(80);
  });
  it('unterstützte Übung: weniger Gegengewicht = Fortschritt', () => {
    const r = recommend(inp([H('a', mkSets(30, [12, 12, 12], 2))], { loadMode: 'assisted', bodyKg: 70 })); expect(r.kind).toBe('increase'); expect(r.weight).toBe(27.5);
  });
  it('1RM-Schätzung', () => { expect(est1RM(100, 10)).toBeCloseTo(133.33, 1); expect(est1RM(100, 0)).toBe(0); });
});
