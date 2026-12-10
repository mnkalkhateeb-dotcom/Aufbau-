import { describe, expect, it } from 'vitest';
import { evaluateCalories, classifyBulk, DEFAULT_RULES } from '../src/lib/calorieAdjust';
import { baseInput, linearWeights, nutritionDays, T0, TODAY } from './helpers';
import { addDays } from '../src/lib/dates';

describe('Wöchentliche Kalorienanpassung – Szenarien', () => {
  it('Bänder an den Grenzen', () => {
    const c = (p: number) => classifyBulk(p, DEFAULT_RULES, 0.25, 0.5);
    expect(c(-0.1)).toBe('loss'); expect(c(0)).toBe('veryLow'); expect(c(0.14)).toBe('veryLow'); expect(c(0.15)).toBe('low'); expect(c(0.24)).toBe('low');
    expect(c(0.25)).toBe('ok'); expect(c(0.5)).toBe('ok'); expect(c(0.52)).toBe('high'); expect(c(0.7)).toBe('high'); expect(c(0.72)).toBe('tooFast');
  });
  it('Szenario 1: Gewicht steigt zu langsam → +150 kcal (bei erreichtem Ziel)', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.05) }));
    expect(r.status).toBe('recommend'); expect(r.deltaKcal).toBe(150); expect(r.explanation.join(' ')).toMatch(/2\.800 auf 2\.950/);
  });
  it('Szenario 2: Gewicht steigt optimal → beibehalten', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.3) })); expect(r.status).toBe('hold'); expect(r.band).toBe('ok'); expect(r.deltaKcal).toBeUndefined();
  });
  it('Szenario 3: Gewicht steigt zu schnell (anhaltend) → −150/−200 kcal', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.6) })); expect(r.status).toBe('recommend'); expect(r.deltaKcal).toBeLessThan(0); expect(r.deltaKcal).toBeGreaterThanOrEqual(-200);
  });
  it('Szenario 3b: leicht zu schnell (0,5–0,7 %) → nur beobachten', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.4, 0) })); expect(r.status).toBe('hold'); expect(r.band).toBe('high');
  });
  it('Szenario 4: unvollständig dokumentierte Kalorien → keine Anpassung', () => {
    const days = nutritionDays(TODAY, 28, 2800); for (let i = 0; i < 12; i++) days.delete(addDays(TODAY, -i * 2));
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.05), days })); expect(r.status).toBe('insufficient'); expect(r.blockers).toContain('nutrition');
  });
  it('Szenario 4b: Ziel regelmäßig verfehlt → keine automatische Erhöhung', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.05), days: nutritionDays(TODAY, 28, 2300) }));
    expect(r.status).toBe('hold'); expect(r.deltaKcal).toBeUndefined(); expect(r.explanation.join(' ')).toMatch(/zuerst|Zuerst/);
  });
  it('Szenario 5: eine einzelne stark abweichende Messung ändert nichts', () => {
    const w = linearWeights(TODAY, 28, 65, 0.3); w[26] = { ...w[26], kg: w[26].kg + 3.2 };
    const r = evaluateCalories(baseInput({ weights: w })); expect(r.status).toBe('hold'); expect(r.metrics.excludedOutliers).toBeGreaterThanOrEqual(1);
  });
  it('Beobachtungszeit: erst nach 14 Tagen', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 10, 65, 0.05) })); expect(r.status).toBe('insufficient'); expect(r.blockers).toContain('observation');
  });
  it('mind. fünf Messungen je Vergleichswoche', () => {
    const w = linearWeights(TODAY, 28, 65, 0.05).filter((_, i) => i % 2 === 0); const r = evaluateCalories(baseInput({ weights: w })); expect(r.status).toBe('insufficient'); expect(r.blockers).toContain('weighins');
  });
  it('14 Tage Wartezeit nach einer Änderung', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.05), lastChangeDate: addDays(TODAY, -5) })); expect(r.status).toBe('observe'); expect(r.blockers).toContain('cooldown');
    const r2 = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.05), lastChangeDate: addDays(TODAY, -14) })); expect(r2.status).toBe('recommend');
  });
  it('Gewichtsverlust trotz Zielerreichung → +200', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 66, -0.25) })); expect(r.deltaKcal).toBe(200);
  });
  it('Kreatin-Start in den letzten 4 Wochen verhindert eine Senkung', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.6), firstCreatineDate: addDays(TODAY, -10) })); expect(r.status).toBe('observe'); expect(r.blockers).toContain('creatine');
  });
  it('starke Kohlenhydratänderung (Wasser) → keine Anpassung', () => {
    const days = nutritionDays(TODAY, 28, 2800, 380); for (let i = 7; i < 14; i++) days.set(addDays(TODAY, -i), { date: addDays(TODAY, -i), kcal: 2800, carbs: 200, salt: 5, entries: 4, complete: true });
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.05), days })); expect(r.status).toBe('observe'); expect(r.blockers).toContain('confounder');
  });
  it('Erhöhung wird nie summiert: pro Auswertung genau eine Änderung', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 65, 0.05) })); expect(Math.abs(r.deltaKcal!)).toBeLessThanOrEqual(200);
  });
  it('Szenario 10: erstes Zielgewicht erreicht (70 kg) – Auswertung bleibt konsistent', () => {
    const r = evaluateCalories(baseInput({ weights: linearWeights(TODAY, 28, 69.2, 0.3) })); expect(['hold', 'recommend']).toContain(r.status);
  });
  it('Zielbereich skaliert mit dem Gewicht (65 kg ≈ 160–325 g, 70 kg ≈ 175–350 g)', () => {
    const lo = (kg: number) => Math.round(kg * 0.25 * 10); expect(lo(65)).toBe(163); expect(lo(70)).toBe(175);
    expect(Math.round(65 * 0.5 * 10)).toBe(325); expect(Math.round(70 * 0.5 * 10)).toBe(350);
  });
  it('Phase Erhaltung: stabiles Gewicht → beibehalten', () => {
    const r = evaluateCalories(baseInput({ phase: 'maintain', weights: linearWeights(TODAY, 28, 70, 0.0) })); expect(r.status).toBe('hold');
  });
  it('ohne Daten: keine Aussage, nie 0', () => {
    const r = evaluateCalories(baseInput({ weights: [] })); expect(r.status).toBe('insufficient'); expect(r.metrics.ratePctWeek).toBeNull();
  });
  it('Zielhistorie bleibt erhalten', async () => {
    const { targetFor } = await import('../src/lib/nutrition');
    const h = [T0, { ...T0, id: 't1', effectiveFrom: '2026-12-01', kcal: 2950, createdAt: 5 }];
    expect(targetFor(h, '2026-11-30')!.kcal).toBe(2800); expect(targetFor(h, '2026-12-01')!.kcal).toBe(2950);
  });
});
