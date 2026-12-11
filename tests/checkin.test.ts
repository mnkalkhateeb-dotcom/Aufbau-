import { describe, expect, it } from 'vitest';
import { advise, isDue, nextDue, weeklyRate } from '../src/lib/checkin';

describe('Check-in fällig', () => {
  it('ohne Check-in sofort fällig, sonst nach dem Rhythmus', () => {
    expect(isDue([], 14, '2026-12-11')).toBe(true);
    expect(nextDue([{ date: '2026-12-01', kg: 75 }], 14)).toBe('2026-12-15');
    expect(isDue([{ date: '2026-12-01', kg: 75 }], 14, '2026-12-14')).toBe(false);
    expect(isDue([{ date: '2026-12-01', kg: 75 }], 14, '2026-12-15')).toBe(true);
    expect(nextDue([{ date: '2026-12-15', kg: 75 }], 30)).toBe('2027-01-14');
  });
});

describe('Trend und Anpassung', () => {
  const w = (a: number, b: number, days = 14) => [{ date: '2026-12-01', kg: a }, { date: `2026-12-${String(1 + days).padStart(2, '0')}`, kg: b }];
  it('braucht mindestens 7 Tage Abstand', () => {
    expect(weeklyRate(w(75, 76, 5))).toBeNull();
    expect(advise('aufbau', w(75, 76, 5)).delta).toBe(0);
  });
  it('Aufbau: Gewicht steht → +200 kcal', () => expect(advise('aufbau', w(75, 75)).delta).toBe(200));
  it('Aufbau: leicht zu langsam → +100 kcal', () => expect(advise('aufbau', w(75, 75.2)).delta).toBe(100)); // ≈0,13 %/Woche
  it('Aufbau: im Zielbereich → bleibt', () => expect(advise('aufbau', w(75, 75.5)).delta).toBe(0)); // ≈0,33 %/Woche
  it('Aufbau: zu schnell → weniger', () => expect(advise('aufbau', w(75, 77)).delta).toBe(-200)); // ≈1,3 %/Woche
  it('Definieren: nimmt nicht ab → −200 kcal', () => expect(advise('definieren', w(80, 80)).delta).toBe(-200));
  it('Halten: stabil → bleibt', () => expect(advise('halten', w(70, 70.1)).delta).toBe(0));
  it('Anpassung ist auf ±1000 kcal begrenzt', () => expect(advise('aufbau', w(75, 75), 950).delta).toBe(50));
});
