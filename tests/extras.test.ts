import { beforeEach, describe, expect, it } from 'vitest';
import { resetDbForTests, db } from '../src/data/db';
import * as S from '../src/data/services';
import { loadAll } from '../src/data/appData';
import { dueReminders, inQuietHours, isDone } from '../src/lib/reminders';
import { buildIcs } from '../src/lib/ics';
import { csvFiles, zip, toCsv } from '../src/lib/exporters';
import { allFoods, offToFood, recipePerServing, searchFoods, recentMap } from '../src/lib/meals';
import { shakeRecipe } from '../src/data/seed';

const DAY = '2026-12-07'; // Montag
const at = (hm: string) => new Date(`${DAY}T${hm}:00+01:00`).getTime();
beforeEach(async () => { resetDbForTests(); await S.ensureSeeded(DAY); });

describe('Erinnerungen', () => {
  it('Gewichts-Erinnerung feuert zur Zeit, nicht davor, nicht nach dem Zeitfenster', async () => {
    const d = (await loadAll())!;
    expect(dueReminders(d, at('07:00'), DAY, new Set())).toHaveLength(0);
    expect(dueReminders(d, at('07:35'), DAY, new Set())[0]?.cfg.id).toBe('weight');
    expect(dueReminders(d, at('09:00'), DAY, new Set())).toHaveLength(0);       // Fenster (45 min) vorbei
  });
  it('erledigte Aufgaben lösen keine Erinnerung aus', async () => {
    await S.saveWeight(DAY, 65.2); const d = (await loadAll())!;
    expect(isDone(d, 'weightMissing', DAY)).toBe(true);
    expect(dueReminders(d, at('07:35'), DAY, new Set())).toHaveLength(0);
  });
  it('Deduplizierung: bereits ausgelöster Schlüssel feuert nicht erneut', async () => {
    const d = (await loadAll())!; const first = dueReminders(d, at('07:35'), DAY, new Set())[0];
    expect(dueReminders(d, at('07:40'), DAY, new Set([first.key]))).toHaveLength(0);
  });
  it('Mindestabstand und Ruhezeit werden respektiert', async () => {
    await db.settings.update('settings', { quietHours: { enabled: true, from: '07:00', to: '09:00' } }); let d = (await loadAll())!;
    expect(inQuietHours(d, at('07:35'))).toBe(true); expect(dueReminders(d, at('07:35'), DAY, new Set())).toHaveLength(0);
    await db.settings.update('settings', { quietHours: { enabled: false, from: '07:00', to: '09:00' } }); d = (await loadAll())!;
    expect(dueReminders(d, at('07:35'), DAY, new Set(), at('07:30'))).toHaveLength(0);   // letzte Meldung vor 5 min, Mindestabstand 20 min
  });
  it('Sonntagsbericht nur sonntags', async () => {
    const d = (await loadAll())!; expect(dueReminders(d, at('19:00'), DAY, new Set()).some(x => x.cfg.id === 'weekly')).toBe(false);
    const sun = '2026-12-06'; const t = new Date(`${sun}T19:00:00+01:00`).getTime();
    expect(dueReminders(d, t, sun, new Set()).some(x => x.cfg.id === 'weekly')).toBe(true);
  });
});

describe('Export', () => {
  it('ICS enthält Europe/Vienna, Wiederholung und Alarm je Erinnerung', async () => {
    const d = (await loadAll())!; const ics = buildIcs(d.settings.reminders, DAY);
    expect(ics).toContain('BEGIN:VCALENDAR'); expect(ics).toContain('Europe/Vienna'); expect(ics).toContain('RRULE:FREQ=WEEKLY'); expect(ics).toContain('BEGIN:VALARM');
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(d.settings.reminders.length);
  });
  it('CSV: Semikolon, Dezimalkomma, BOM; ZIP hat gültige Signatur', async () => {
    await S.saveWeight(DAY, 65.4, 'morgens'); const f = await csvFiles();
    expect(f['gewicht.csv'].startsWith('﻿')).toBe(true); expect(f['gewicht.csv']).toContain('2026-12-07;65,4;morgens');
    const blob = zip(f); const u = new Uint8Array(await blob.arrayBuffer()); expect(String.fromCharCode(u[0], u[1])).toBe('PK'); expect(blob.size).toBeGreaterThan(200);
    expect(toCsv([['a;b', 'c"d']])).toContain('"a;b";"c""d"');
  });
});

describe('Lebensmittel', () => {
  it('Suche findet Umlaute/Teilwörter und bevorzugt Favoriten', () => {
    const foods = allFoods([]); expect(searchFoods(foods, 'haferfl', new Map()).some(f => f.id === 'haferflocken')).toBe(true);
    expect(searchFoods(foods, 'muesli', new Map())[0].name).toMatch(/Müsli/); expect(searchFoods(foods, '', new Map())).toHaveLength(0);
    const fav = allFoods([{ ...foods.find(f => f.id === 'reis-gekocht')!, favorite: true }]); expect(searchFoods(fav, 'reis', new Map())[0].id).toBe('reis-gekocht');
    expect(recentMap([]).size).toBe(0);
  });
  it('Aufbau-Shake: Nährwerte aus Zutaten, Portionen teilen', () => {
    const r = shakeRecipe(); const p = recipePerServing(r); expect(p.kcal).toBeGreaterThan(600); expect(p.protein).toBeGreaterThan(30);
    const two = recipePerServing({ ...r, servings: 2 }); expect(two.kcal).toBeCloseTo(p.kcal / 2, -1);
  });
  it('Open-Food-Facts-Produkt: Werte korrekt übernommen, unvollständige abgelehnt', () => {
    const f = offToFood({ code: '123', product_name: 'Test Skyr', brands: 'Marke, X', nutriments: { 'energy-kcal_100g': 63, proteins_100g: '11', carbohydrates_100g: 4, fat_100g: 0.2, salt_100g: 0.1 } })!;
    expect(f.id).toBe('off-123'); expect(f.per100.protein).toBe(11); expect(f.brand).toBe('Marke'); expect(f.source).toBe('off');
    expect(offToFood({ code: '1', product_name: 'Kaputt', nutriments: { proteins_100g: 3 } })).toBeNull();
    expect(offToFood({ code: '2', product_name: 'kJ', nutriments: { energy_100g: 418.4, proteins_100g: 1, carbohydrates_100g: 1, fat_100g: 1 } })!.per100.kcal).toBe(100);
  });
  it('Rezepte und Vorlagen werden gespeichert und gelöscht', async () => {
    await S.saveRecipe({ ...shakeRecipe(), id: 'r2', name: 'Test' }); expect(await db.recipes.get('r2')).toBeTruthy(); await S.deleteRecipe('r2'); expect(await db.recipes.get('r2')).toBeUndefined();
  });
});

describe('Plan bearbeiten', () => {
  it('Übung hinzufügen, verschieben, löschen hält die Reihenfolge lückenlos', async () => {
    const before = await db.planExercises.where('dayId').equals('d1').count(); await S.addPlanExercise('d1', 'chest-press' in {} ? 'x' : (await db.exercises.toArray())[0].id);
    const list = (await db.planExercises.where('dayId').equals('d1').toArray()).sort((a, b) => a.order - b.order); expect(list).toHaveLength(before + 1);
    const last = list[list.length - 1]; await S.movePlanExercise(last.id, -1); const moved = (await db.planExercises.where('dayId').equals('d1').toArray()).sort((a, b) => a.order - b.order);
    expect(moved[moved.length - 2].id).toBe(last.id); await S.deletePlanExercise(last.id);
    expect((await db.planExercises.where('dayId').equals('d1').toArray()).map(x => x.order).sort((a, b) => a - b)).toEqual(Array.from({ length: before }, (_, i) => i));
  });
  it('Wochentage tauschen', async () => {
    const d1 = (await db.planDays.get('d1'))!; await S.swapWeekdays('d1', 2); const a = await db.planDays.get('d1'); const b = await db.planDays.get('d2');
    expect(a!.weekday).toBe(2); expect(b!.weekday).toBe(d1.weekday);
  });
});
