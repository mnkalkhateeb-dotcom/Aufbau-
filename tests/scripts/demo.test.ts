/**
 * Erzeugt docs/demo-backup.json – ein klar als DEMO gekennzeichneter Beispieldatensatz, ausschließlich für Screenshots/Tests.
 * Wird nur mit DEMO=1 ausgeführt und niemals in die App eingebaut. Import in der App: Einstellungen → Sicherung importieren.
 */
import { describe, it, beforeAll } from 'vitest';
import { writeFileSync } from 'node:fs';
import { db, resetDbForTests } from '../../src/data/db';
import { ensureSeeded, saveWeight, saveCheckIn, addFoodEntry, startSession, saveSession, finishSession, exportBackup, setNutritionComplete, addWater, setCreatine } from '../../src/data/services';
import { addDays, range, weekdayOf } from '../../src/lib/dates';
import { BUILTIN_FOODS } from '../../src/data/foods';
import { scaleNutrients } from '../../src/lib/nutrition';
import { uid } from '../../src/lib/units';

const TODAY = '2026-12-06'; const START = '2026-11-08';
const noise = (i: number) => [0.12, -0.15, 0.05, -0.08, 0.18, -0.1, 0.02][i % 7];
describe.runIf(process.env.DEMO === '1')('Demo-Datensatz', () => {
  beforeAll(async () => { await resetDbForTests(); await ensureSeeded(START); });
  it('erzeugt docs/demo-backup.json', async () => {
    await db.profile.update('me', { name: 'Demo', startDate: START, startWeightKg: 65 }); await db.settings.update('settings', { onboardingDone: true });
    const days = range(START, TODAY); const food = (id: string) => BUILTIN_FOODS.find(f => f.id === id)!;
    const meals: [string, string, number][] = [['breakfast', 'haferflocken', 80], ['breakfast', 'milch', 300], ['breakfast', 'banane', 120], ['lunch', 'reis-gekocht', 300], ['lunch', 'haehnchen-gebraten', 180], ['lunch', 'brokkoli', 150], ['snack', 'skyr', 250], ['snack', 'mandeln', 30], ['dinner', 'nudeln-gekocht', 320], ['dinner', 'thunfisch-dose', 120], ['dinner', 'olivenoel', 15]];
    for (const [i, date] of days.entries()) {
      if (date < TODAY || true) await saveWeight(date, Math.round((65 + (0.33 / 7) * i + noise(i) * 1.2) * 10) / 10);
      if (i % 3 !== 2) await saveCheckIn({ date, sleepHours: [7, 7.5, 6.5, 8, 7][i % 5], sleepQuality: 3 + (i % 3 === 0 ? 1 : 0), recovery: 3 + (i % 4 === 0 ? 1 : 0), soreness: 2 + (i % 5 === 0 ? 1 : 0), energy: 3 + (i % 2), stress: 2, soreMuscles: i % 6 === 0 ? ['chest', 'triceps'] : [] } as any);
      if (date < TODAY && i < days.length - 1) {
        for (const [slot, id, g] of meals) { const f = food(id); const k = 0.96 + (i % 5) * 0.02; await addFoodEntry({ date, slot: slot as any, name: f.name, amount: Math.round(g * k), unit: f.unit, foodId: f.id, ...scaleNutrients(f.per100, g * k) }); }
        await setNutritionComplete(date, true); await addWater(date, 2500); if (i % 2 === 0) await setCreatine(date, true);
      }
      if (weekdayOf(date) === 7 && date >= addDays(START, 6)) await db.measurements.put({ id: uid(), date, waist: 74.5 + (i / 7) * 0.2, ...(i % 28 < 7 ? { chest: 94 + i / 20, armL: 31.5 + i / 40, armR: 32 + i / 40, thigh: 55 + i / 30 } : {}) } as any);
    }
    const plan = await db.planDays.toArray();
    for (const date of days.filter(d => d < TODAY)) {
      const pd = plan.find(p => p.weekday === weekdayOf(date)); if (!pd || pd.type !== 'train' || Math.random() < 0) continue;
      const wk = Math.floor(days.indexOf(date) / 7); const t0 = new Date(date + 'T16:30:00+01:00').getTime();
      const s = await startSession(pd.id, date, t0); let t = t0 + 4 * 60000;
      s.exercises = s.exercises.map(e => {
        const base = e.sets.length ? e.sets[0].weight : (e.loadMode === 'bodyweight' ? 0 : 20); const w = Math.max(e.weightStep, base || (e.loadMode === 'perHand' ? 8 : 25)) + Math.floor(wk / 2) * e.weightStep;
        const n = Math.max(2, Math.min(3, e.plannedSets)); const sets = Array.from({ length: n }, (_, k) => ({ id: uid(), type: 'work' as const, weight: w, reps: Math.min(e.repMax, e.repMin + (k === 0 ? 2 : k === 1 ? 1 : 0) + (wk % 2)), rir: 2, done: true, ts: (t += 3 * 60000) }));
        return { ...e, sets };
      });
      await saveSession(s); await finishSession(s.id, 'completed', t + 60000);
    }
    const out = await exportBackup(false); (out as any).demo = true;
    writeFileSync('docs/demo-backup.json', JSON.stringify(out));
  }, 60000);
});
