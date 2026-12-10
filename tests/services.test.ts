import { beforeEach, describe, expect, it } from 'vitest';
import { resetDbForTests, db } from '../src/data/db';
import * as S from '../src/data/services';
import { loadAll } from '../src/data/appData';
import { activeSession, dayTotals, evaluate, nutriMap, targetOn, trainingWeekStatus, progressionFor, planItems } from '../src/lib/derive';
import { shakeRecipe } from '../src/data/seed';
import { sumNutrients } from '../src/lib/nutrition';
import { addDays, range } from '../src/lib/dates';
import { linearWeights, mkSets, TODAY } from './helpers';
import { evaluateAchievements } from '../src/lib/achievements';
import { findPRs } from '../src/lib/records';
import { buildWeeklyReport } from '../src/lib/report';

beforeEach(async () => { resetDbForTests(); await S.ensureSeeded('2026-11-09'); });

describe('Start & Seed', () => {
  it('Profil, Startziele, Plan und Rezept sind vorhanden – keine erfundenen Messwerte', async () => {
    const d = (await loadAll())!;
    expect(d.profile.heightCm).toBe(176); expect(d.profile.startWeightKg).toBe(65); expect(d.profile.goalWeights).toEqual({ first: 70, second: 75 });
    expect(d.targets).toHaveLength(1); expect(d.targets[0]).toMatchObject({ kcal: 2800, protein: 140, carbs: 380, fat: 80 });
    expect(d.weights).toHaveLength(0); expect(d.sessions).toHaveLength(0); expect(d.foodLog).toHaveLength(0); expect(d.checkins).toHaveLength(0);
    expect(d.planDays).toHaveLength(7); expect(d.planExercises.filter(p => p.dayId === 'd1')).toHaveLength(7); expect(d.planExercises).toHaveLength(34);
    expect(d.profile.birthDate).toBeUndefined();
  });
  it('Seeding ist idempotent', async () => { await S.ensureSeeded(); await S.ensureSeeded(); expect(await db.exercises.count()).toBe(25); expect(await db.targets.count()).toBe(1); });
  it('Aufbau-Shake: Nährwerte aus den Zutaten', () => {
    const r = shakeRecipe(); const t = sumNutrients(r.ingredients.map(i => ({ kcal: i.per100.kcal * i.grams / 100, protein: i.per100.protein * i.grams / 100, carbs: i.per100.carbs * i.grams / 100, fat: i.per100.fat * i.grams / 100 })));
    expect(r.ingredients.map(i => i.grams)).toEqual([60, 250, 25, 120, 15]); expect(t.protein).toBeGreaterThan(35); expect(t.protein).toBeLessThan(42); expect(t.kcal).toBeGreaterThan(600); expect(t.kcal).toBeLessThan(700);
  });
});
describe('Gewicht: Dubletten & rückwirkende Korrekturen', () => {
  it('ein Eintrag je Tag; Korrektur überschreibt', async () => {
    await S.saveWeight('2026-11-10', 65.4); await S.saveWeight('2026-11-10', 65.1); expect(await db.weights.count()).toBe(1); expect((await db.weights.get('2026-11-10'))!.kg).toBe(65.1);
  });
  it('rückwirkend eintragen und löschen', async () => { await S.saveWeight('2026-11-01', 64.8); await S.saveWeight('2026-11-12', 65.5); await S.deleteWeight('2026-11-01'); expect((await db.weights.toArray()).map(w => w.date)).toEqual(['2026-11-12']); });
  it('unplausible Werte werden abgelehnt', async () => { await expect(S.saveWeight('2026-11-10', 6.5)).rejects.toThrow(); });
  it('Check-in: fehlende Werte bleiben undefined, Überspringen löscht nichts', async () => {
    await S.saveCheckIn({ date: '2026-11-10', sleepHours: 7.5 }); await S.skipCheckIn('2026-11-10'); const c = (await db.checkins.get('2026-11-10'))!; expect(c.sleepHours).toBe(7.5); expect(c.weightKg).toBeUndefined();
    await S.skipCheckIn('2026-11-11'); expect((await db.checkins.get('2026-11-11'))!.skipped).toBe(true); expect((await db.weights.count())).toBe(0);
  });
  it('Check-in mit Gewicht schreibt Tagesgewicht', async () => { await S.saveCheckIn({ date: '2026-11-10', weightKg: 65.3, energy: 4 }); expect((await db.weights.get('2026-11-10'))!.kg).toBe(65.3); });
});
describe('Ziele, Anpassungen, Historie', () => {
  async function feed(perWeek: number, kcal = 2800) {
    for (const p of linearWeights(TODAY, 28, 65, perWeek)) await db.weights.put({ date: p.date, kg: p.kg, ts: 1 });
    for (const date of range(addDays(TODAY, -27), TODAY)) await S.addFoodEntry({ date, slot: 'lunch', name: 'Tag', amount: 1, unit: 'Portion', kcal, protein: 140, carbs: 380, fat: 80, quick: true });
  }
  it('Empfehlung wird angelegt, aber nicht automatisch übernommen', async () => {
    await feed(0.05); const r = await S.runAdjustmentCycle(TODAY); expect(r.created?.status).toBe('pending'); expect(r.created?.deltaKcal).toBe(150);
    expect(targetOn((await loadAll())!, TODAY).kcal).toBe(2800);
  });
  it('mehrfache Auswertung erzeugt keine zweite Empfehlung (keine Aufsummierung)', async () => {
    await feed(0.05); await S.runAdjustmentCycle(TODAY); const r2 = await S.runAdjustmentCycle(TODAY); expect(r2.created).toBeUndefined(); expect(await db.adjustments.count()).toBe(1);
  });
  it('Übernehmen setzt neues Ziel ab heute, Historie bleibt', async () => {
    await feed(0.05); const { created } = await S.runAdjustmentCycle(TODAY); await S.acceptAdjustment(created!.id, TODAY); const d = (await loadAll())!;
    expect(targetOn(d, TODAY).kcal).toBe(2950); expect(targetOn(d, addDays(TODAY, -1)).kcal).toBe(2800); expect(d.adjustments[0].status).toBe('accepted');
    expect(targetOn(d, TODAY).carbs).toBe(Math.round((2950 - 140 * 4 - 80 * 9) / 4));   // Protein/Fett bleiben, Kohlenhydrate gleichen aus
  });
  it('nach Übernahme: 14 Tage Beobachtung', async () => {
    await feed(0.05); const { created } = await S.runAdjustmentCycle(TODAY); await S.acceptAdjustment(created!.id, TODAY); const ev = evaluate((await loadAll())!, TODAY); expect(ev.status).toBe('observe');
  });
  it('Rückgängig stellt vorheriges Ziel her und protokolliert', async () => {
    await feed(0.05); const { created } = await S.runAdjustmentCycle(TODAY); await S.acceptAdjustment(created!.id, TODAY); expect(await S.undoLastChange(TODAY)).toBe(true);
    const d = (await loadAll())!; expect(targetOn(d, TODAY).kcal).toBe(2800); expect(d.targets.length).toBe(3); expect(d.adjustments[0].status).toBe('undone');
  });
  it('Automatik aktiv: Änderung wird selbst übernommen und gemeldet', async () => {
    const s = (await db.settings.get('settings'))!; await db.settings.put({ ...s, autoCalorieAdjust: true }); await feed(0.05);
    const r = await S.runAdjustmentCycle(TODAY); expect(r.auto).toBe(true); expect(targetOn((await loadAll())!, TODAY).kcal).toBe(2950); expect(r.created!.status).toBe('auto');
  });
  it('Eigene Anpassung', async () => { await feed(0.05); const { created } = await S.runAdjustmentCycle(TODAY); await S.customAdjustment(created!.id, 2900, TODAY); expect(targetOn((await loadAll())!, TODAY).kcal).toBe(2900); });
  it('Auto-Makros im Auto-Modus', async () => {
    const s = (await db.settings.get('settings'))!; await db.settings.put({ ...s, macroMode: 'auto' }); await feed(0.3);
    const t = await S.maybeUpdateAutoMacros(TODAY, true); expect(t).not.toBeNull(); expect(t!.protein).toBeGreaterThanOrEqual(130); expect(t!.kcal).toBe(2800);
    expect(targetOn((await loadAll())!, addDays(TODAY, -3)).protein).toBe(140);
  });
});
describe('Ernährungstagebuch', () => {
  it('Summen, Bearbeiten, Löschen, Vortag kopieren', async () => {
    const e = await S.addFoodEntry({ date: '2026-11-10', slot: 'breakfast', name: 'Haferflocken', amount: 60, unit: 'g', kcal: 223, protein: 8, carbs: 35, fat: 4 });
    await S.addFoodEntry({ date: '2026-11-10', slot: 'lunch', name: 'Reis', amount: 200, unit: 'g', kcal: 260, protein: 5, carbs: 56, fat: 1 });
    let d = (await loadAll())!; expect(dayTotals(d, '2026-11-10').kcal).toBe(483);
    await S.updateFoodEntry(e.id, { kcal: 300 }); d = (await loadAll())!; expect(dayTotals(d, '2026-11-10').kcal).toBe(560);
    expect(await S.copyDay('2026-11-10', '2026-11-11')).toBe(2); d = (await loadAll())!; expect(dayTotals(d, '2026-11-11').kcal).toBe(560);
    const del = await S.deleteFoodEntry(e.id); d = (await loadAll())!; expect(dayTotals(d, '2026-11-10').kcal).toBe(260);
    await S.restoreFoodEntry(del!); d = (await loadAll())!; expect(dayTotals(d, '2026-11-10').kcal).toBe(560);
  });
  it('Tag als vollständig markieren zählt als dokumentiert', async () => { await S.setNutritionComplete('2026-11-12', true); expect(nutriMap((await loadAll())!).get('2026-11-12')!.complete).toBe(true); });
});
describe('Training: Start, Wiederherstellung, Abbruch, Verschieben', () => {
  it('Training starten legt Sätze nach Plan an; Neustart findet aktive Einheit wieder', async () => {
    const s = await S.startSession('d1', '2026-11-09', 1000); expect(s.exercises).toHaveLength(7); expect(s.exercises[0].nameEn).toBe('Chest Press'); expect(s.exercises[0].plannedSets).toBe(2); // Woche 1: 3 → 2
    s.exercises[0].sets.push({ id: 'x', type: 'work', weight: 30, reps: 8, rir: 3, done: true }); s.rest = { endsAt: 5000, total: 180 }; await S.saveSession(s);
    resetDbForTestsKeep(); const again = activeSession((await loadAll())!)!; expect(again.id).toBe(s.id); expect(again.exercises[0].sets[0].weight).toBe(30); expect(again.rest!.endsAt).toBe(5000);
    expect((await S.startSession('d1', '2026-11-09')).id).toBe(s.id);
  });
  it('Szenario 8: Abbruch behält erledigte Sätze; ohne Sätze wird nichts gespeichert', async () => {
    const s = await S.startSession('d1', '2026-11-09', 1000); s.exercises[0].sets.push({ id: 'a', type: 'work', weight: 30, reps: 8, rir: 3, done: true }, { id: 'b', type: 'work', weight: 30, reps: 0, done: false }); await S.saveSession(s);
    const fin = (await S.finishSession(s.id, 'aborted', 9000))!; expect(fin.status).toBe('aborted'); expect(fin.exercises[0].sets).toHaveLength(1);
    const s2 = await S.startSession('d1', '2026-11-10'); expect(await S.finishSession(s2.id, 'aborted')).toBeNull(); expect(await db.sessions.count()).toBe(1);
  });
  it('Pausieren: Dauer ohne Pausenzeit', async () => {
    const s = await S.startSession('d1', '2026-11-09', 0); s.exercises[0].sets.push({ id: 'a', type: 'work', weight: 30, reps: 8, done: true }); s.pausedMs = 600000; await S.saveSession(s);
    const fin = (await S.finishSession(s.id, 'completed', 3600000))!; const { sessionDurationSec } = await import('../src/lib/derive'); expect(sessionDurationSec(fin)).toBe(3000);
  });
  it('Szenario 9: verpasster Trainingstag wird erkannt (ohne Wertung der Vergangenheit davor)', async () => {
    const d = (await loadAll())!; const w = trainingWeekStatus(d, '2026-11-12'); // Do
    expect(w.find(x => x.date === '2026-11-09')!.missed).toBe(true); expect(w.find(x => x.date === '2026-11-11')!.missed).toBe(false); expect(w.find(x => x.date === '2026-11-12')!.isToday).toBe(true);
  });
  it('Progression berücksichtigt nur gleiches Gerät und gleichen Wiederholungsbereich', async () => {
    const mk = async (date: string, exId: string, model: string, reps: number[]) => { const s = await S.startSession('d1', date, Date.parse(date)); const ex = s.exercises.find(e => e.exerciseId === exId)!; ex.machineKey = model; ex.sets = mkSets(30, reps, 2); await S.saveSession(s); await S.finishSession(s.id, 'completed', Date.parse(date) + 3600000); };
    await mk('2026-11-09', 'chest-press', '|', [10, 9, 8]);                                  // Montag 6–10
    let d = (await loadAll())!; const it = planItems(d, 'd5', '2026-11-13').find(i => i.ex.id === 'chest-press')!;   // Freitag 8–12 → anderer Bereich
    const r = progressionFor(d, it, '2026-11-13'); expect(r.kind).toBe('first'); expect(r.reason).toMatch(/Orientierung/);
    const it2 = planItems(d, 'd1', '2026-11-16').find(i => i.ex.id === 'chest-press')!; expect(progressionFor(d, it2, '2026-11-16').kind).toBe('hold');
  });
});
describe('Rekorde, Meilensteine, Bericht', () => {
  it('PR wird erkannt, erste Einheit nicht', async () => {
    const mk = async (date: string, w: number, reps: number[]) => { const s = await S.startSession('d1', date, Date.parse(date)); s.exercises[0].sets = mkSets(w, reps, 2); await S.saveSession(s); await S.finishSession(s.id, 'completed', Date.parse(date) + 1); };
    await mk('2026-11-09', 30, [10, 9, 8]); expect(findPRs((await loadAll())!)).toHaveLength(0); await mk('2026-11-16', 32.5, [10, 9, 8]); const prs = findPRs((await loadAll())!); expect(prs).toHaveLength(1); expect(prs[0].exerciseId).toBe('chest-press');
  });
  it('Gewichtsmeilensteine werden über den Trend bestätigt', async () => {
    for (const p of linearWeights(TODAY, 14, 68.6, 0.5, 0)) await db.weights.put({ date: p.date, kg: p.kg, ts: 1 });
    await db.weights.put({ date: TODAY, kg: 70.4, ts: 2 });
    const m = evaluateAchievements((await loadAll())!, TODAY); expect(m.find(x => x.id === 'g67.5')!.unlocked).toBe(true); expect(m.find(x => x.id === 'g70')!.unlocked).toBe(false); expect(m.find(x => x.id === 'g70')!.pending).toMatch(/Trend/);
    for (const k of range(addDays(TODAY, -6), TODAY)) await db.weights.put({ date: k, kg: 70.6, ts: 3 });
    expect(evaluateAchievements((await loadAll())!, TODAY).find(x => x.id === 'g70')!.unlocked).toBe(true);
  });
  it('Wochenbericht nutzt nur vorhandene Daten', async () => {
    const r = buildWeeklyReport((await loadAll())!, '2026-11-09'); expect(r.currentWeight).toBeNull(); expect(r.avgKcal).toBeNull(); expect(r.avgSleep).toBeNull(); expect(r.sessionsDone).toBe(0);
  });
  it('Bericht wird sonntags erzeugt, sobald Daten vorliegen', async () => {
    await S.saveWeight('2026-12-02', 65.5); await S.ensureWeeklyReports('2026-12-06'); expect((await db.reports.toArray()).map(r => r.weekStart)).toContain('2026-11-30');
  });
});
describe('Backup, Import, Löschen', () => {
  it('Export → Löschen → Import stellt alles wieder her (inkl. Fotos)', async () => {
    await S.saveWeight('2026-11-10', 65.2); await S.addFoodEntry({ date: '2026-11-10', slot: 'lunch', name: 'x', amount: 1, unit: 'Portion', kcal: 500, protein: 30, carbs: 50, fat: 10 });
    await S.savePhoto({ date: '2026-11-10', view: 'front', blob: new Blob(['abc'], { type: 'image/jpeg' }) });
    const backup = JSON.parse(JSON.stringify(await S.exportBackup(true))); expect(backup.photos).toHaveLength(1);
    await S.wipeAll(); expect(await db.weights.count()).toBe(0); expect(await db.photos.count()).toBe(0); expect((await db.settings.get('settings'))!.onboardingDone).toBe(false);
    const res = await S.importBackup(backup, 'replace'); expect(res.ok).toBe(true);
    expect((await db.weights.get('2026-11-10'))!.kg).toBe(65.2); expect(await db.foodLog.count()).toBe(1); const ph = (await db.photos.toArray())[0]; expect(ph.blob.size).toBe(3);
  });
  it('ungültige Dateien werden abgelehnt, ohne Daten zu verändern', async () => {
    await S.saveWeight('2026-11-10', 65.2);
    expect((await S.importBackup({ foo: 1 })).ok).toBe(false); expect((await S.importBackup({ app: 'aufbau', schema: 99, data: {} })).ok).toBe(false); expect((await S.importBackup({ app: 'aufbau', schema: 1, data: { weights: [] } })).ok).toBe(false);
    expect(await db.weights.count()).toBe(1);
  });
  it('Zusammenführen überschreibt gleiche Schlüssel, behält andere', async () => {
    await S.saveWeight('2026-11-10', 65.2); const b = JSON.parse(JSON.stringify(await S.exportBackup(false))); await S.saveWeight('2026-11-11', 66); b.data.weights[0].kg = 64.9;
    await S.importBackup(b, 'merge'); expect((await db.weights.get('2026-11-10'))!.kg).toBe(64.9); expect(await db.weights.count()).toBe(2);
  });
});
describe('Training: gleichzeitige Änderungen', () => {
  it('schnell aufeinanderfolgende Aktionen (Satz + Pausenstart + Wechsel) überschreiben sich nicht', async () => {
    const s = await S.startSession('d1', '2026-11-09', 1000);
    const set = (id: string) => ({ id, type: 'work' as const, weight: 30, reps: 8, rir: 2, done: true });
    // alle drei Änderungen im selben Tick – wie bei „Satz abschließen“ → Pause starten → nächste Übung
    await Promise.all([
      S.updateSession(s.id, x => ({ ...x, exercises: x.exercises.map((e, i) => (i === 0 ? { ...e, sets: [...e.sets, set('a')] } : e)) })),
      S.updateSession(s.id, x => ({ ...x, rest: { endsAt: 5000, total: 120 } })),
      S.updateSession(s.id, x => ({ ...x, exercises: x.exercises.map((e, i) => (i === 0 ? { ...e, sets: [...e.sets, set('b')] } : e)), currentIdx: 1 })),
    ]);
    const cur = (await db.sessions.get(s.id))!;
    expect(cur.exercises[0].sets.map(x => x.id)).toEqual(['a', 'b']); expect(cur.rest?.total).toBe(120); expect(cur.currentIdx).toBe(1);
  });
  it('Änderung an einer nicht mehr vorhandenen Session ist wirkungslos', async () => {
    await S.updateSession('gibt-es-nicht', x => ({ ...x, note: 'x' })); expect(await db.sessions.count()).toBe(0);
  });
});
function resetDbForTestsKeep() { /* gleiche DB, neuer Lesezugriff = simulierter Neustart */ }
void targetOn; void sumNutrients;
