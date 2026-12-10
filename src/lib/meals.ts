import type { Food, FoodEntry, MealSlot, Nutrients, Recipe } from '../data/types';
import { BUILTIN_FOODS, FOOD_BY_ID } from '../data/foods';
import { scaleNutrients, sumNutrients } from './nutrition';

export const SLOTS: { id: MealSlot; label: string; short: string }[] = [
  { id: 'breakfast', label: 'Frühstück', short: 'Frühstück' }, { id: 'lunch', label: 'Mittagessen', short: 'Mittag' }, { id: 'dinner', label: 'Abendessen', short: 'Abend' },
  { id: 'snack', label: 'Snacks', short: 'Snack' }, { id: 'pre', label: 'Vor dem Training', short: 'Vor Training' }, { id: 'post', label: 'Nach dem Training', short: 'Nach Training' },
];
export const slotLabel = (s: MealSlot) => SLOTS.find(x => x.id === s)?.label ?? s;
export const defaultSlot = (hour: number): MealSlot => (hour < 10 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 17 ? 'snack' : 'dinner');

/** Eingebaute Lebensmittel + eigene/gespeicherte (letztere überschreiben gleiche IDs, z. B. Favoriten). */
export function allFoods(saved: Food[]): Food[] {
  const m = new Map<string, Food>(BUILTIN_FOODS.map(f => [f.id, f])); for (const f of saved) m.set(f.id, f); return [...m.values()];
}
export const fold = (s: string) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]/g, ' ');
export function searchFoods(list: Food[], q: string, recent: Map<string, number>, limit = 40): Food[] {
  const toks = fold(q).split(/\s+/).filter(Boolean); if (!toks.length) return [];
  const sc = (f: Food) => { const n = fold(f.name + ' ' + (f.brand ?? '')); if (!toks.every(t => n.includes(t))) return -1; let s = 0; if (n.startsWith(toks[0])) s += 30; if (n.split(' ').includes(toks[0])) s += 10; if (f.favorite) s += 15; if (recent.has(f.id)) s += 12; if (f.source === 'custom') s += 8; s -= n.length / 20; return s; };
  return list.map(f => [f, sc(f)] as const).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).slice(0, limit).map(x => x[0]);
}
export function recentFoods(entries: FoodEntry[], foods: Food[], n = 20): Food[] {
  const last = new Map<string, number>(); for (const e of entries) if (e.foodId) last.set(e.foodId, Math.max(last.get(e.foodId) ?? 0, e.createdAt));
  const byId = new Map(foods.map(f => [f.id, f])); return [...last.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => byId.get(id)).filter(Boolean).slice(0, n) as Food[];
}
export const recentMap = (entries: FoodEntry[]) => { const m = new Map<string, number>(); for (const e of entries) if (e.foodId) m.set(e.foodId, Math.max(m.get(e.foodId) ?? 0, e.createdAt)); return m; };

export const recipeTotals = (r: Recipe): Nutrients => sumNutrients(r.ingredients.map(i => scaleNutrients(i.per100, i.grams)));
export const recipePerServing = (r: Recipe): Nutrients => { const t = recipeTotals(r), n = Math.max(1, r.servings); return { kcal: Math.round(t.kcal / n), protein: +(t.protein / n).toFixed(1), carbs: +(t.carbs / n).toFixed(1), fat: +(t.fat / n).toFixed(1), fiber: +((t.fiber ?? 0) / n).toFixed(1), sugar: +((t.sugar ?? 0) / n).toFixed(1), satFat: +((t.satFat ?? 0) / n).toFixed(1), salt: +((t.salt ?? 0) / n).toFixed(2) }; };
export const ideaNutrients = (items: { foodId: string; grams: number }[]): Nutrients => sumNutrients(items.map(i => { const f = FOOD_BY_ID.get(i.foodId); return f ? scaleNutrients(f.per100, i.grams) : { kcal: 0, protein: 0, carbs: 0, fat: 0 }; }));

/** Matching OFF-Produkt → eigenes Lebensmittel-Objekt. Nur genutzt, wenn der Nutzer Online-Abfragen erlaubt hat. */
export interface OffProduct { code: string; product_name?: string; brands?: string; quantity?: string; serving_quantity?: number | string; nutriments?: Record<string, number | string | undefined> }
export function offToFood(p: OffProduct): Food | null {
  const n = p.nutriments ?? {}; const num = (k: string) => { const v = n[k]; const x = typeof v === 'string' ? parseFloat(v) : v; return typeof x === 'number' && isFinite(x) ? x : undefined; };
  let kcal = num('energy-kcal_100g'); if (kcal === undefined) { const kj = num('energy_100g'); if (kj !== undefined) kcal = Math.round(kj / 4.184); }
  const protein = num('proteins_100g'), carbs = num('carbohydrates_100g'), fat = num('fat_100g');
  if (!p.product_name || kcal === undefined || protein === undefined || carbs === undefined || fat === undefined) return null;
  const sv = typeof p.serving_quantity === 'string' ? parseFloat(p.serving_quantity) : p.serving_quantity;
  return { id: 'off-' + p.code, name: p.product_name.trim(), brand: p.brands?.split(',')[0]?.trim(), barcode: p.code, unit: 'g', source: 'off', createdAt: Date.now(),
    per100: { kcal, protein, carbs, fat, fiber: num('fiber_100g'), sugar: num('sugars_100g'), satFat: num('saturated-fat_100g'), salt: num('salt_100g') }, servingG: sv && sv > 0 ? sv : undefined, servingName: sv && sv > 0 ? `1 Portion (${sv} g)` : undefined };
}
const OFF = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,brands,quantity,serving_quantity,nutriments';
export async function offByBarcode(code: string): Promise<Food | null> {
  const r = await fetch(`${OFF}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`); if (!r.ok) throw new Error('Open Food Facts nicht erreichbar');
  const j = await r.json(); if (j.status !== 1 || !j.product) return null; return offToFood({ ...j.product, code });
}
export async function offSearch(q: string): Promise<Food[]> {
  const r = await fetch(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=15&fields=${FIELDS}`); if (!r.ok) throw new Error('Open Food Facts nicht erreichbar');
  const j = await r.json(); return ((j.products ?? []) as OffProduct[]).map(offToFood).filter(Boolean) as Food[];
}
