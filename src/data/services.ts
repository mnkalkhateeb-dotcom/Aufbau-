/** Schreibende Operationen. Alle Änderungen laufen über diese Funktionen (testbar, transaktional wo nötig). */
import { db, TABLES } from './db';
import { loadAll, AppData } from './appData';
import type { Adjustment, CheckIn, DateKey, FoodEntry, MealSlot, Session, SessionExercise, TargetEntry, WeightEntry } from './types';
import { defaultProfile, defaultSettings, PLAN_DAYS, PLAN_EXERCISES, shakeRecipe, startTarget } from './seed';
import { EXERCISES } from './exercises';
import { addDays, dateKey, weekStartOf } from '../lib/dates';
import { uid, round } from '../lib/units';
import { avgWeightNow, evaluate, lastCalorieChange, planDayForDate, planItems, progressionFor, targetOn, toSessionExercise } from '../lib/derive';
import { computeMacros } from '../lib/nutrition';
import { programWeek, weekPlan } from '../lib/periodization';
import { buildWeeklyReport } from '../lib/report';
import { evaluateAchievements } from '../lib/achievements';

export const SCHEMA_VERSION = 1;

export async function ensureSeeded(today = dateKey()): Promise<void> {
  const seeded = await db.meta.get('seeded');
  if (seeded) return;
  await db.transaction('rw', TABLES.map(t => db[t]), async () => {
    await db.profile.put(defaultProfile(today)); await db.settings.put(defaultSettings());
    await db.targets.put(startTarget());
    await db.exercises.bulkPut(EXERCISES); await db.planDays.bulkPut(PLAN_DAYS); await db.planExercises.bulkPut(PLAN_EXERCISES);
    await db.recipes.put(shakeRecipe());
    await db.meta.put({ key: 'seeded', value: Date.now() });
  });
}
export async function requestPersistence(): Promise<boolean> {
  try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
}

// ── Gewicht & Check-in ───────────────────────────────────────────────────────
export async function saveWeight(date: DateKey, kg: number, note?: string): Promise<WeightEntry> {
  if (!(kg >= 20 && kg <= 400)) throw new Error('Unplausibles Gewicht');
  const e: WeightEntry = { date, kg: round(kg, 1), ts: Date.now(), note };
  await db.transaction('rw', db.weights, db.checkins, async () => {
    await db.weights.put(e);                              // ein Eintrag je Tag → keine Dubletten, Korrektur überschreibt
    const c = await db.checkins.get(date); if (c) await db.checkins.put({ ...c, weightKg: e.kg, updatedAt: Date.now() });
  });
  return e;
}
export async function deleteWeight(date: DateKey) {
  await db.transaction('rw', db.weights, db.checkins, async () => {
    await db.weights.delete(date); const c = await db.checkins.get(date); if (c?.weightKg !== undefined) { const { weightKg, ...rest } = c; await db.checkins.put({ ...rest, updatedAt: Date.now() }); }
  });
}
const clean = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && !(typeof v === 'number' && Number.isNaN(v)))) as T;
export async function saveCheckIn(c: Partial<CheckIn> & { date: DateKey }) {
  await db.transaction('rw', db.checkins, db.weights, async () => {
    const prev = await db.checkins.get(c.date);
    const next = clean({ ...prev, ...c, skipped: false, updatedAt: Date.now() }) as CheckIn;
    await db.checkins.put(next);
    if (c.weightKg !== undefined && c.weightKg !== null) await db.weights.put({ date: c.date, kg: round(c.weightKg, 1), ts: Date.now() });
  });
}
export async function skipCheckIn(date: DateKey) {
  const prev = await db.checkins.get(date);
  if (prev && !prev.skipped) return; // vorhandene Daten bleiben unangetastet
  await db.checkins.put({ ...(prev ?? { date }), skipped: true, updatedAt: Date.now() });
}
export async function deleteCheckIn(date: DateKey) { await db.checkins.delete(date); }

// ── Tageslog ─────────────────────────────────────────────────────────────────
export async function addWater(date: DateKey, ml: number) {
  const l = (await db.dayLogs.get(date)) ?? { date, waterMl: 0, creatine: false };
  await db.dayLogs.put({ ...l, waterMl: Math.max(0, l.waterMl + ml) });
}
export async function setCreatine(date: DateKey, taken: boolean) {
  const l = (await db.dayLogs.get(date)) ?? { date, waterMl: 0, creatine: false };
  await db.dayLogs.put({ ...l, creatine: taken, creatineTs: taken ? Date.now() : undefined });
}
export async function setNutritionComplete(date: DateKey, v: boolean) {
  const l = (await db.dayLogs.get(date)) ?? { date, waterMl: 0, creatine: false };
  await db.dayLogs.put({ ...l, nutritionComplete: v });
}

// ── Ernährung ────────────────────────────────────────────────────────────────
export async function addFoodEntry(e: Omit<FoodEntry, 'id' | 'createdAt'> & { id?: string }): Promise<FoodEntry> {
  const full = { ...e, id: e.id ?? uid(), createdAt: Date.now() } as FoodEntry; await db.foodLog.put(full);
  if (full.foodId) await db.foods.update(full.foodId, { lastUsed: Date.now() }).catch(() => 0);
  await touchRecent(full); return full;
}
async function touchRecent(e: FoodEntry) { if (e.foodId) await db.meta.put({ key: 'recent:' + e.foodId, value: Date.now() }); }
export async function updateFoodEntry(id: string, patch: Partial<FoodEntry>) { await db.foodLog.update(id, patch); }
export async function deleteFoodEntry(id: string): Promise<FoodEntry | undefined> { const e = await db.foodLog.get(id); await db.foodLog.delete(id); return e; }
export async function restoreFoodEntry(e: FoodEntry) { await db.foodLog.put(e); }
export async function copyDay(from: DateKey, to: DateKey, slots?: MealSlot[]): Promise<number> {
  const src = (await db.foodLog.where('date').equals(from).toArray()).filter(e => !slots || slots.includes(e.slot));
  const copies = src.map(e => ({ ...e, id: uid(), date: to, createdAt: Date.now() }));
  await db.foodLog.bulkPut(copies); return copies.length;
}

// ── Ziele & Anpassungen ──────────────────────────────────────────────────────
export async function setTargets(t: { kcal: number; protein: number; carbs: number; fat: number }, reason: string, source: TargetEntry['source'], from: DateKey = dateKey()): Promise<TargetEntry> {
  const e: TargetEntry = { id: uid(), effectiveFrom: from, ...t, reason, source, createdAt: Date.now() }; await db.targets.put(e); return e;
}
/** Neues Kalorienziel → Makros: auto = aus Gewicht/Anteilen, manuell = Protein & Fett bleiben, Kohlenhydrate gleichen aus. */
export function targetsForKcal(d: AppData, kcal: number, today: DateKey) {
  const cur = targetOn(d, today); const s = d.settings;
  if (s.macroMode === 'auto') { const m = computeMacros({ kcal, weightKg: avgWeightNow(d, today), proteinPerKg: s.proteinPerKg, fatMode: s.fatMode, fatPct: s.fatPct, fatPerKg: s.fatPerKg }); return { kcal, protein: m.protein, carbs: m.carbs, fat: m.fat }; }
  const carbs = Math.max(0, Math.round((kcal - cur.protein * 4 - cur.fat * 9) / 4)); return { kcal, protein: cur.protein, carbs, fat: cur.fat };
}
export async function applyKcalChange(d: AppData, kcal: number, reason: string, source: TargetEntry['source'], today = dateKey()) {
  return setTargets(targetsForKcal(d, kcal, today), reason, source, today);
}
/** Wertet aus und legt höchstens EINE offene Empfehlung an (nie kumulativ). Bei aktivierter Automatik wird sie direkt übernommen und protokolliert. */
export async function runAdjustmentCycle(today = dateKey()): Promise<{ created?: Adjustment; auto?: boolean }> {
  const d = await loadAll(); if (!d) return {};
  const cur = targetOn(d, today); const res = evaluate(d, today);
  const pending = d.adjustments.filter(a => a.status === 'pending');
  for (const p of pending) if (p.baseKcal !== cur.kcal) await db.adjustments.update(p.id, { status: 'superseded', resolvedAt: Date.now() });   // Ziel wurde zwischenzeitlich geändert
  const stillPending = (await db.adjustments.where('status').equals('pending').toArray());
  if (res.status !== 'recommend' || res.deltaKcal === undefined) {
    for (const p of stillPending) if (today > addDays(dateKey(p.createdAt), 6)) await db.adjustments.update(p.id, { status: 'superseded', resolvedAt: Date.now() });
    return {};
  }
  if (stillPending.length) return {};
  const recent = d.adjustments.find(a => a.status !== 'superseded' && a.createdAt > Date.now() - 6 * 86400000 && dateKey(a.createdAt) > addDays(today, -7));
  if (recent) return {};
  const to = Math.min(5500, Math.max(1500, cur.kcal + res.deltaKcal));
  const adj: Adjustment = { id: uid(), createdAt: Date.now(), asOf: today, status: 'pending', deltaKcal: to - cur.kcal, baseKcal: cur.kcal, toKcal: to, optional: res.optional, headline: res.headline, explanation: res.explanation, metrics: res.metrics as unknown as Adjustment['metrics'] };
  if (d.settings.autoCalorieAdjust && !res.optional) {
    const t = await applyKcalChange(d, to, `Automatische Anpassung: ${res.headline}`, 'auto', today);
    adj.status = 'auto'; adj.appliedTargetId = t.id; adj.resolvedAt = Date.now(); await db.adjustments.put(adj); return { created: adj, auto: true };
  }
  await db.adjustments.put(adj); return { created: adj };
}
export async function acceptAdjustment(id: string, today = dateKey()) {
  const d = await loadAll(); const a = await db.adjustments.get(id); if (!d || !a || a.status !== 'pending') return;
  const cur = targetOn(d, today); const kcal = cur.kcal + a.deltaKcal;    // relativ zum aktuellen Ziel – keine doppelte Anwendung
  const t = await applyKcalChange(d, kcal, a.headline, 'recommendation', today);
  await db.adjustments.update(id, { status: 'accepted', toKcal: kcal, appliedTargetId: t.id, resolvedAt: Date.now() });
}
export async function declineAdjustment(id: string) { await db.adjustments.update(id, { status: 'declined', resolvedAt: Date.now() }); }
export async function customAdjustment(id: string, kcal: number, today = dateKey()) {
  const d = await loadAll(); const a = await db.adjustments.get(id); if (!d || !a) return;
  const t = await applyKcalChange(d, kcal, `Eigene Anpassung (Empfehlung war ${a.toKcal} kcal)`, 'manual', today);
  await db.adjustments.update(id, { status: 'custom', toKcal: kcal, appliedTargetId: t.id, resolvedAt: Date.now() });
}
export async function undoLastChange(today = dateKey()): Promise<boolean> {
  const all = (await db.targets.toArray()).sort((a, b) => a.createdAt - b.createdAt);
  const changes = all.filter(t => t.source !== 'start' && t.source !== 'undo');
  const last = changes[changes.length - 1]; if (!last) return false;
  const idx = all.findIndex(t => t.id === last.id); const prev = all.slice(0, idx).reverse().find(t => t.source !== 'undo') ?? all[0];
  if (!prev || prev.id === last.id) return false;
  await setTargets({ kcal: prev.kcal, protein: prev.protein, carbs: prev.carbs, fat: prev.fat }, `Rückgängig: Änderung vom ${last.effectiveFrom} (${last.reason})`, 'undo', today);
  const adj = (await db.adjustments.toArray()).find(a => a.appliedTargetId === last.id); if (adj) await db.adjustments.update(adj.id, { status: 'undone' });
  // die zurückgenommene Änderung darf die Beobachtungszeit nicht erneut auslösen: gilt als neuer Ausgangspunkt
  return true;
}
/** Dynamische Makros (nur im Auto-Modus), höchstens einmal pro Woche. */
export async function maybeUpdateAutoMacros(today = dateKey(), force = false): Promise<TargetEntry | null> {
  const d = await loadAll(); if (!d || d.settings.macroMode !== 'auto') return null;
  const last = d.settings.lastMacroUpdate; if (!force && last && last > addDays(today, -7)) return null;
  const cur = targetOn(d, today); const t = targetsForKcal(d, cur.kcal, today);
  await db.settings.update('settings', { lastMacroUpdate: today });
  if (Math.abs(t.protein - cur.protein) < 5 && Math.abs(t.carbs - cur.carbs) < 10 && Math.abs(t.fat - cur.fat) < 3) return null;
  return setTargets(t, `Makros an aktuelles Ø-Gewicht (${round(avgWeightNow(d, today), 1)} kg) angepasst`, 'macro-auto', today);
}

// ── Training ─────────────────────────────────────────────────────────────────
export async function startSession(dayId: string, today = dateKey(), nowTs = Date.now()): Promise<Session> {
  const existing = await db.sessions.where('status').equals('active').first(); if (existing) return existing;
  const d = (await loadAll())!; const day = d.planDays.find(x => x.id === dayId)!;
  const wk = programWeek(d.profile.startDate, today); const rir = weekPlan(wk).rir;
  const items = planItems(d, dayId, today);
  const exs: SessionExercise[] = items.map((it, i) => toSessionExercise(it, progressionFor(d, it, today), i, rir, uid()));
  const s: Session = { id: uid(), date: today, planDayId: dayId, dayName: day.name, weekday: day.weekday, startedAt: nowTs, pausedMs: 0, status: 'active', exercises: exs, currentIdx: 0, programWeek: wk, bodyKg: avgWeightNow(d, today) };
  await db.sessions.put(s); return s;
}
export async function saveSession(s: Session) { await db.sessions.put(s); }
/** Serialisierte Änderung am gespeicherten Stand – verhindert, dass zwei schnell aufeinanderfolgende Aktionen (z. B. Satz + Pausen-Start) einander überschreiben. */
let sessionChain: Promise<unknown> = Promise.resolve();
export function updateSession(id: string, fn: (s: Session) => Session): Promise<void> {
  const p = sessionChain.then(async () => { const cur = await db.sessions.get(id); if (cur) await db.sessions.put(fn(cur)); });
  sessionChain = p.catch(() => undefined); return p;
}
export async function finishSession(id: string, status: 'completed' | 'aborted', nowTs = Date.now()): Promise<Session | null> {
  const s = await db.sessions.get(id); if (!s) return null;
  const done = s.exercises.reduce((n, e) => n + e.sets.filter(x => x.done).length, 0);
  if (status === 'aborted' && done === 0) { await db.sessions.delete(id); return null; }
  const end = s.pausedAt ?? nowTs; const paused = s.pausedAt ? s.pausedMs : s.pausedMs;
  const fin: Session = { ...s, status, endedAt: end, pausedMs: paused, pausedAt: undefined, rest: undefined };
  // unvollständige Sätze (nicht abgeschlossen) werden verworfen
  fin.exercises = fin.exercises.map(e => ({ ...e, sets: e.sets.filter(x => x.done) }));
  await db.sessions.put(fin); return fin;
}
export async function deleteSession(id: string) { await db.sessions.delete(id); }
// ── Berichte & Meilensteine ──────────────────────────────────────────────────
export async function ensureWeeklyReports(today = dateKey()) {
  const d = await loadAll(); if (!d) return;
  const thisWeek = weekStartOf(today); const sunday = addDays(thisWeek, 6);
  const have = new Set(d.reports.map(r => r.weekStart));
  const first = weekStartOf(d.profile.startDate);
  // Bericht für die laufende Woche ab Sonntag, außerdem fehlende abgeschlossene Wochen (max. 8 zurück)
  const targets: DateKey[] = []; if (today >= sunday) targets.push(thisWeek);
  for (let i = 1; i <= 8; i++) { const w = addDays(thisWeek, -7 * i); if (w >= first) targets.push(w); }
  for (const w of targets) if (!have.has(w)) { const hasData = d.weights.some(x => x.date >= w && x.date <= addDays(w, 6)) || d.sessions.some(s => s.date >= w && s.date <= addDays(w, 6)); if (hasData) await db.reports.put({ weekStart: w, generatedAt: Date.now(), data: buildWeeklyReport(d, w) }); }
}
export async function regenerateReport(weekStart: DateKey) { const d = (await loadAll())!; await db.reports.put({ weekStart, generatedAt: Date.now(), data: buildWeeklyReport(d, weekStart) }); }
export async function syncAchievements(today = dateKey()): Promise<string[]> {
  const d = await loadAll(); if (!d) return [];
  const have = new Set(d.achievements.map(a => a.id)); const fresh = evaluateAchievements(d, today).filter(a => a.unlocked && !have.has(a.id));
  for (const a of fresh) await db.achievements.put({ id: a.id, unlockedAt: Date.now(), date: today, detail: a.detail });
  return fresh.map(a => a.id);
}

// ── Backup, Import, Löschen ──────────────────────────────────────────────────
async function blobToDataUrl(b: Blob): Promise<string> {
  const bytes = new Uint8Array(await b.arrayBuffer()); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${b.type || 'application/octet-stream'};base64,${btoa(bin)}`;
}
const dataUrlToBlob = async (u: string) => (await fetch(u)).blob();
export async function exportBackup(includePhotos = true) {
  const data: Record<string, unknown[]> = {}; for (const t of TABLES) data[t] = await db[t].toArray();
  const photos = includePhotos ? await Promise.all((await db.photos.toArray()).map(async p => ({ ...p, blob: await blobToDataUrl(p.blob) }))) : [];
  return { app: 'aufbau', schema: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data, photos };
}
export interface ImportResult { ok: boolean; error?: string; counts?: Record<string, number> }
export async function importBackup(obj: any, mode: 'replace' | 'merge' = 'replace'): Promise<ImportResult> {
  if (!obj || obj.app !== 'aufbau' || typeof obj.data !== 'object') return { ok: false, error: 'Das ist keine gültige AUFBAU-Sicherung.' };
  if (typeof obj.schema !== 'number' || obj.schema > SCHEMA_VERSION) return { ok: false, error: 'Die Sicherung stammt aus einer neueren App-Version.' };
  if (!Array.isArray(obj.data.weights ?? []) || !obj.data.profile?.length || !obj.data.settings?.length) return { ok: false, error: 'Die Sicherung ist unvollständig (Profil/Einstellungen fehlen).' };
  const counts: Record<string, number> = {};
  const photos = await Promise.all((obj.photos ?? []).map(async (p: any) => ({ ...p, blob: await dataUrlToBlob(p.blob) })));
  await db.transaction('rw', [...TABLES.map(t => db[t]), db.photos], async () => {
    if (mode === 'replace') { for (const t of TABLES) await db[t].clear(); await db.photos.clear(); }
    for (const t of TABLES) { const rows = obj.data[t]; if (Array.isArray(rows) && rows.length) { await (db[t] as any).bulkPut(rows); counts[t] = rows.length; } }
    if (photos.length) await db.photos.bulkPut(photos);
  });
  return { ok: true, counts };
}
export async function wipeAll(): Promise<void> {
  await db.transaction('rw', [...TABLES.map(t => db[t]), db.photos], async () => { for (const t of TABLES) await db[t].clear(); await db.photos.clear(); });
  await ensureSeeded();
}
export async function savePhoto(p: { date: DateKey; view: 'front' | 'side' | 'back' | 'exercise' | 'meal'; blob: Blob; weightKg?: number; note?: string }) {
  const id = uid(); await db.photos.put({ id, createdAt: Date.now(), ...p }); return id;
}

// ── Plan & Übungen bearbeiten (vergangene Trainingsprotokolle bleiben unberührt: Sessions speichern Schnappschüsse) ──
export async function updatePlanDay(id: string, patch: Partial<import('./types').PlanDay>) { await db.planDays.update(id, patch); }
export async function swapWeekdays(idA: string, newWeekday: number) {
  await db.transaction('rw', db.planDays, async () => { const a = await db.planDays.get(idA); const other = (await db.planDays.toArray()).find(x => x.weekday === newWeekday && x.id !== idA); if (!a) return; if (other) await db.planDays.update(other.id, { weekday: a.weekday }); await db.planDays.update(idA, { weekday: newWeekday }); });
}
export async function addPlanExercise(dayId: string, exerciseId: string, v: { sets: number; repMin: number; repMax: number; restSec: number } = { sets: 3, repMin: 8, repMax: 12, restSec: 120 }) {
  const n = await db.planExercises.where('dayId').equals(dayId).count(); await db.planExercises.put({ id: uid(), dayId, exerciseId, order: n, ...v });
}
export async function updatePlanExercise(id: string, patch: Partial<import('./types').PlanExercise>) { await db.planExercises.update(id, patch); }
export async function deletePlanExercise(id: string) {
  const pe = await db.planExercises.get(id); if (!pe) return; await db.planExercises.delete(id);
  const rest = (await db.planExercises.where('dayId').equals(pe.dayId).toArray()).sort((a, b) => a.order - b.order); await db.planExercises.bulkPut(rest.map((r, i) => ({ ...r, order: i })));
}
export async function movePlanExercise(id: string, dir: -1 | 1) {
  const pe = await db.planExercises.get(id); if (!pe) return; const list = (await db.planExercises.where('dayId').equals(pe.dayId).toArray()).sort((a, b) => a.order - b.order);
  const i = list.findIndex(x => x.id === id), j = i + dir; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; await db.planExercises.bulkPut(list.map((r, k) => ({ ...r, order: k })));
}
export async function saveExercise(e: import('./types').Exercise) { await db.exercises.put(e); }
export async function deleteExercise(id: string) { await db.transaction('rw', db.exercises, db.planExercises, async () => { await db.exercises.delete(id); await db.planExercises.where('exerciseId').equals(id).delete(); }); }

// ── Lebensmittel, Rezepte, Vorlagen ──────────────────────────────────────────
export async function saveFood(f: import('./types').Food) { await db.foods.put(f); }
export async function deleteFood(id: string) { await db.foods.delete(id); }
/** Favorit setzen; eingebaute Lebensmittel werden dafür als Kopie in der Datenbank abgelegt. */
export async function toggleFavorite(f: import('./types').Food) { await db.foods.put({ ...f, favorite: !f.favorite }); }
export async function saveRecipe(r: import('./types').Recipe) { await db.recipes.put(r); }
export async function deleteRecipe(id: string) { await db.recipes.delete(id); }
export async function saveTemplate(t: import('./types').MealTemplate) { await db.templates.put(t); }
export async function deleteTemplate(id: string) { await db.templates.delete(id); }
