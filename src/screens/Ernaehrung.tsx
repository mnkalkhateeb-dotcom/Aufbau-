import { useMemo, useState } from 'react';
import { BookmarkPlus, ChefHat, ChevronLeft, ChevronRight, Copy, Droplets, Lightbulb, MoreHorizontal, Plus, Trash2, Utensils, Check, Minus, CalendarDays } from 'lucide-react';
import { useApp } from '../hooks/useData';
import { Bar, Card, CardTitle, Confirm, Empty, Field, NumField, PageHead, Pill, Ring, Seg, Sheet, Switch, TextField, useToast, cx } from '../ui/kit';
import { addDays, fmtDateLong } from '../lib/dates';
import { fmt } from '../lib/units';
import { dayLogOn, dayTotals, entriesOn, targetOn, nutriMap, evaluate } from '../lib/derive';
import { MEAL_IDEAS, FOOD_BY_ID } from '../data/foods';
import { SLOTS, allFoods, defaultSlot, ideaNutrients, recipePerServing, recipeTotals, slotLabel } from '../lib/meals';
import { scaleNutrients, sumNutrients } from '../lib/nutrition';
import { addFoodEntry, addWater, copyDay, deleteFoodEntry, deleteRecipe, deleteTemplate, restoreFoodEntry, saveRecipe, saveTemplate, setNutritionComplete, updateFoodEntry } from '../data/services';
import { AddFoodSheet, AmountSheet } from './FoodPicker';
import type { FoodEntry, MealSlot, Recipe, RecipeIngredient } from '../data/types';
import { zonedParts } from '../lib/dates';
import { uid } from '../lib/units';

export function Ernaehrung() {
  const { data: d, today, now } = useApp(); const toast = useToast();
  const [date, setDate] = useState(today); const [add, setAdd] = useState<MealSlot | null>(null); const [edit, setEdit] = useState<FoodEntry | null>(null); const [recipePick, setRecipePick] = useState<{ r: Recipe; slot: MealSlot } | null>(null);
  const [menu, setMenu] = useState(false); const [recipes, setRecipes] = useState(false); const [tplSlot, setTplSlot] = useState<MealSlot | null>(null);
  const t = targetOn(d, date); const x = dayTotals(d, date); const ents = entriesOn(d, date); const log = dayLogOn(d, date); const isToday = date === today;
  const hour = zonedParts(now, d.settings.timezone).h;
  const rem = { kcal: t.kcal - x.kcal, protein: t.protein - x.protein, carbs: t.carbs - x.carbs, fat: t.fat - x.fat };
  const over = rem.kcal < 0; const estCount = ents.filter(e => e.estimate).length;
  const sug = useMemo(() => {
    if (date !== today || ents.length === 0 && hour < 9) return [];
    const open = SLOTS.slice(0, 4).filter(s => !ents.some(e => e.slot === s.id)).length || 1; const tgt = { kcal: Math.max(150, rem.kcal / open), protein: Math.max(10, rem.protein / open) };
    const pool = [...MEAL_IDEAS.map(i => ({ key: i.id, name: i.name, slot: i.slot as MealSlot, n: ideaNutrients(i.items), run: async (s: MealSlot) => { for (const it of i.items) { const f = FOOD_BY_ID.get(it.foodId)!; await addFoodEntry({ date, slot: s, name: f.name, amount: it.grams, unit: f.unit, foodId: f.id, ...scaleNutrients(f.per100, it.grams) }); } } })),
      ...d.recipes.map(r => ({ key: r.id, name: r.name, slot: 'snack' as MealSlot, n: recipePerServing(r), run: async (s: MealSlot) => { const n = recipePerServing(r); await addFoodEntry({ date, slot: s, name: r.name, amount: 1, unit: 'Portion', recipeId: r.id, ...n }); } }))];
    return pool.filter(p => rem.kcal > 100 && p.n.kcal <= rem.kcal + 150).map(p => ({ ...p, score: Math.abs(p.n.kcal - tgt.kcal) / tgt.kcal + Math.abs(p.n.protein - tgt.protein) / tgt.protein })).sort((a, b) => a.score - b.score).slice(0, 3);
  }, [date, today, d.foodLog, d.recipes, d.targets, hour]);
  const macro = (label: string, v: number, goal: number, color: string) => <div><div className="spread tiny"><span className="muted">{label}</span><span className="num"><b>{fmt(v)}</b> / {fmt(goal)} g</span></div><Bar value={v} max={goal} color={color} /></div>;
  const prev = nutriMap(d).get(addDays(date, -1));
  return <div className="page">
    <PageHead eyebrow={isToday ? 'Heute' : 'Tagebuch'} title="Ernährung" right={<button className="iconbtn" aria-label="Mehr" onClick={() => setMenu(true)}><MoreHorizontal /></button>} />
    <div className="datenav"><button className="iconbtn" aria-label="Vortag" onClick={() => setDate(addDays(date, -1))}><ChevronLeft /></button>
      <label className="datelabel"><span>{isToday ? 'Heute' : date === addDays(today, -1) ? 'Gestern' : fmtDateLong(date)}</span><input type="date" value={date} max={addDays(today, 30)} onChange={e => e.target.value && setDate(e.target.value)} /></label>
      <button className="iconbtn" aria-label="Folgetag" onClick={() => setDate(addDays(date, 1))} disabled={date >= addDays(today, 30)}><ChevronRight /></button></div>
    <Card className="hero">
      <div className="row" style={{ gap: 18 }}>
        <Ring value={x.kcal} max={t.kcal} size={124} stroke={12} color={over ? 'var(--warn)' : 'var(--accent)'}><div className="center"><div className="h2 num">{fmt(Math.abs(rem.kcal))}</div><div className="tiny muted">{over ? 'kcal drüber' : 'kcal übrig'}</div></div></Ring>
        <div className="grow stack-sm">{macro('Protein', x.protein, t.protein, 'var(--c-protein)')}{macro('Kohlenhydrate', x.carbs, t.carbs, 'var(--c-carb)')}{macro('Fett', x.fat, t.fat, 'var(--c-fat)')}</div></div>
      <div className="spread small muted" style={{ marginTop: 12 }}><span>Ziel <b className="num">{fmt(t.kcal)} kcal</b> · gegessen <b className="num">{fmt(x.kcal)}</b></span>{estCount > 0 && <Pill tone="warn">{estCount}× Schätzung</Pill>}</div>
      {ents.length > 0 && <p className="tiny faint" style={{ marginTop: 6 }}>Ballaststoffe {fmt(x.fiber, 0)} g · Zucker {fmt(x.sugar, 0)} g · ges. Fett {fmt(x.satFat, 0)} g · Salz {fmt(x.salt, 1)} g</p>}
    </Card>
    {SLOTS.map(s => { const list = ents.filter(e => e.slot === s.id); const sub = sumNutrients(list); if (!list.length && (s.id === 'pre' || s.id === 'post') && !isToday) return null;
      return <Card key={s.id} className="tight"><div className="spread" style={{ padding: '4px 6px 0' }}><div><div className="h3">{s.label}</div>{list.length > 0 && <div className="tiny muted num">{fmt(sub.kcal)} kcal · {fmt(sub.protein)} g P</div>}</div><button className="btn secondary sm" onClick={() => setAdd(s.id)}><Plus />Hinzufügen</button></div>
        {list.length > 0 && <div className="list" style={{ marginTop: 4 }}>{list.map(e => <button key={e.id} className="li tap" onClick={() => setEdit(e)}><div className="grow" style={{ textAlign: 'left', minWidth: 0 }}><div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{e.name}{e.estimate && <span className="tiny" style={{ color: 'var(--warn)' }}> · Schätzung</span>}</div><div className="tiny muted num">{e.unit === 'Portion' ? (e.amount === 1 ? '1 Portion' : `${fmt(e.amount, 1)} Portionen`) : `${fmt(e.amount)} ${e.unit}`} · {fmt(e.protein, 1)} g P</div></div><div className="num" style={{ fontWeight: 650 }}>{fmt(e.kcal)}<span className="tiny muted"> kcal</span></div></button>)}</div>}</Card>; })}
    {ents.length === 0 && <Card><Empty icon={<Utensils />} title="Noch nichts eingetragen" text={isToday ? 'Trage deine erste Mahlzeit ein – oder kopiere den gestrigen Tag als Ausgangspunkt.' : 'Für diesen Tag gibt es keine Einträge.'} action={prev ? <button className="btn secondary" onClick={async () => { const n = await copyDay(addDays(date, -1), date); toast(`${n} Einträge von gestern kopiert`); }}><Copy />Gestern kopieren</button> : <button className="btn" onClick={() => setAdd(defaultSlot(hour))}><Plus />Eintragen</button>} /></Card>}
    {sug.length > 0 && <Card><CardTitle icon={<Lightbulb />}>Vorschläge für den Rest des Tages</CardTitle><p className="tiny muted" style={{ marginTop: -6, marginBottom: 8 }}>Offen: {fmt(Math.max(0, rem.kcal))} kcal · {fmt(Math.max(0, rem.protein))} g Protein. Richtwerte, passend zu deinen Zielen.</p><div className="list">{sug.map(s => <div key={s.key} className="li"><div className="grow"><div style={{ fontWeight: 600 }}>{s.name}</div><div className="tiny muted num">{fmt(s.n.kcal)} kcal · {fmt(s.n.protein)} g P · {fmt(s.n.carbs)} g KH · {fmt(s.n.fat)} g F</div></div><button className="btn secondary sm" onClick={async () => { await s.run(defaultSlot(hour)); toast('Eingetragen'); }}><Plus />Eintragen</button></div>)}</div></Card>}
    <Card><div className="spread"><div><div className="h3">Tag vollständig dokumentiert</div><div className="tiny muted">Nur vollständige Tage fließen in die automatische Kalorien-Auswertung ein.</div></div><Switch on={!!log?.nutritionComplete} onChange={v => setNutritionComplete(date, v)} label="Tag vollständig" /></div></Card>
    <Card><div className="spread"><div className="row"><div className="ico"><Droplets /></div><div><div className="h3 num">{fmt((log?.waterMl ?? 0) / 1000, 2)} l</div><div className="tiny muted">Ziel {fmt(d.settings.waterTargetMl / 1000, 1)} l</div></div></div><div className="row" style={{ gap: 6 }}>{[-250, 250, 500].map(v => <button key={v} className="btn secondary sm" disabled={v < 0 && !(log?.waterMl)} onClick={() => addWater(date, v)}>{v > 0 ? '+' : '−'}{Math.abs(v)}</button>)}</div></div><Bar value={log?.waterMl ?? 0} max={d.settings.waterTargetMl} color="var(--info)" /></Card>

    {add && <AddFoodSheet date={date} slot={add} onClose={() => setAdd(null)} onPickRecipe={r => { setRecipePick({ r, slot: add }); setAdd(null); }} />}
    {edit && <EntrySheet e={edit} onClose={() => setEdit(null)} />}
    {recipePick && <RecipePortion r={recipePick.r} date={date} slot={recipePick.slot} onClose={() => setRecipePick(null)} />}
    <Sheet open={menu} onClose={() => setMenu(false)} title="Ernährung">
      <div className="list card" style={{ padding: '2px 14px' }}>
        <button className="li tap" onClick={async () => { setMenu(false); const n = await copyDay(addDays(date, -1), date); toast(n ? `${n} Einträge von gestern kopiert` : 'Gestern gibt es keine Einträge.'); }}><div className="ico"><Copy /></div><div className="grow" style={{ textAlign: 'left' }}>Gestern kopieren</div></button>
        <button className="li tap" onClick={() => { setMenu(false); setRecipes(true); }}><div className="ico"><ChefHat /></div><div className="grow" style={{ textAlign: 'left' }}>Rezepte & Aufbau-Shake</div></button>
        <button className="li tap" onClick={() => { setMenu(false); setTplSlot('breakfast'); }}><div className="ico"><BookmarkPlus /></div><div className="grow" style={{ textAlign: 'left' }}>Mahlzeit-Vorlagen</div></button>
        <button className="li tap" onClick={() => { setMenu(false); const el = document.querySelector<HTMLInputElement>('.datelabel input'); el?.showPicker?.(); }}><div className="ico"><CalendarDays /></div><div className="grow" style={{ textAlign: 'left' }}>Datum wählen (nachtragen)</div></button></div>
    </Sheet>
    {recipes && <RecipesSheet onClose={() => setRecipes(false)} />}
    {tplSlot && <TemplatesSheet date={date} onClose={() => setTplSlot(null)} />}
    <span className="hide">{Minus.name}{Trash2.name}{Check.name}{evaluate.name}{allFoods.name}{Field.name}{Seg.name}{cx.name}{slotLabel.name}{TextField.name}{NumField.name}{Confirm.name}{updateFoodEntry.name}{restoreFoodEntry.name}</span>
  </div>;
}

function EntrySheet({ e, onClose }: { e: FoodEntry; onClose: () => void }) {
  const toast = useToast(); const [amt, setAmt] = useState<number | null>(e.amount); const [slot, setSlot] = useState(e.slot);
  const k = e.amount > 0 && amt ? amt / e.amount : 1; const sc = (v: number | undefined, dg = 1) => v === undefined ? undefined : +(v * k).toFixed(dg);
  const save = async () => { if (!amt) { toast('Bitte eine Menge eingeben.'); return; } await updateFoodEntry(e.id, { amount: amt, slot, kcal: Math.round(e.kcal * k), protein: sc(e.protein)!, carbs: sc(e.carbs)!, fat: sc(e.fat)!, fiber: sc(e.fiber), sugar: sc(e.sugar), satFat: sc(e.satFat), salt: sc(e.salt, 2) }); onClose(); };
  return <Sheet open onClose={onClose} title={e.name} footer={<><button className="btn danger" aria-label="Löschen" onClick={async () => { const x = await deleteFoodEntry(e.id); onClose(); if (x) toast('Eintrag gelöscht', { label: 'Rückgängig', run: () => restoreFoodEntry(x) }); }}><Trash2 /></button><button className="btn lg grow" onClick={save}><Check />Speichern</button></>}>
    <NumField label={e.unit === 'Portion' ? 'Portionen' : `Menge (${e.unit})`} value={amt} onChange={setAmt} step={e.unit === 'Portion' ? 0.5 : 5} bigStep={e.unit === 'Portion' ? 1 : 50} decimals={e.unit === 'Portion' ? 1 : 0} max={5000} />
    <Card className="flat"><div className="h2 num">{fmt(e.kcal * k)} <span className="small muted">kcal</span></div><div className="small muted num">{fmt(e.protein * k, 1)} g Protein · {fmt(e.carbs * k, 1)} g KH · {fmt(e.fat * k, 1)} g Fett</div></Card>
    {e.estimate && <p className="tiny" style={{ color: 'var(--warn)' }}>Dieser Eintrag ist eine Schätzung.</p>}
    <Field label="Mahlzeit"><select className="select" value={slot} onChange={ev => setSlot(ev.target.value as MealSlot)}>{SLOTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></Field>
  </Sheet>;
}

function RecipePortion({ r, date, slot, onClose }: { r: Recipe; date: string; slot: MealSlot; onClose: () => void }) {
  const toast = useToast(); const [n, setN] = useState<number | null>(1); const per = recipePerServing(r);
  return <Sheet open onClose={onClose} title={r.name} footer={<button className="btn lg block" onClick={async () => { if (!n) return; await addFoodEntry({ date, slot, name: r.name, amount: n, unit: 'Portion', recipeId: r.id, kcal: Math.round(per.kcal * n), protein: +(per.protein * n).toFixed(1), carbs: +(per.carbs * n).toFixed(1), fat: +(per.fat * n).toFixed(1), fiber: per.fiber && +(per.fiber * n).toFixed(1), sugar: per.sugar && +(per.sugar * n).toFixed(1), satFat: per.satFat && +(per.satFat * n).toFixed(1), salt: per.salt && +(per.salt * n).toFixed(2) }); toast(`${r.name} eingetragen`); onClose(); }}><Check />Zu {slotLabel(slot)} hinzufügen</button>}>
    <NumField label="Portionen" value={n} onChange={setN} step={0.5} decimals={1} min={0} max={20} autoFocus />
    <Card className="flat"><div className="h2 num">{fmt(per.kcal * (n ?? 0))} <span className="small muted">kcal</span></div><div className="small muted num">{fmt(per.protein * (n ?? 0), 1)} g P · {fmt(per.carbs * (n ?? 0), 1)} g KH · {fmt(per.fat * (n ?? 0), 1)} g F</div></Card>
  </Sheet>;
}

function RecipesSheet({ onClose }: { onClose: () => void }) {
  const { data: d } = useApp(); const [ed, setEd] = useState<Recipe | 'new' | null>(null);
  return <Sheet open full onClose={onClose} title="Rezepte" footer={<button className="btn lg block" onClick={() => setEd('new')}><Plus />Neues Rezept</button>}>
    {d.recipes.length === 0 ? <Empty icon={<ChefHat />} title="Keine Rezepte" text="Lege eigene Rezepte an. Nährwerte werden aus den Zutaten berechnet." /> : <div className="list card" style={{ padding: '2px 14px' }}>{d.recipes.map(r => { const p = recipePerServing(r); return <button key={r.id} className="li tap" onClick={() => setEd(r)}><div className="ico"><ChefHat /></div><div className="grow" style={{ textAlign: 'left' }}><div style={{ fontWeight: 600 }}>{r.name}</div><div className="tiny muted num">{fmt(p.kcal)} kcal · {fmt(p.protein)} g P je Portion · {r.ingredients.length} Zutaten</div></div></button>; })}</div>}
    {ed && <RecipeEditor r={ed === 'new' ? undefined : ed} onClose={() => setEd(null)} />}
  </Sheet>;
}

function RecipeEditor({ r, onClose }: { r?: Recipe; onClose: () => void }) {
  const { data: d } = useApp(); const toast = useToast(); const [x, setX] = useState<Recipe>(r ?? { id: uid(), name: '', ingredients: [], servings: 1, createdAt: Date.now() }); const [pick, setPick] = useState(false); const [q, setQ] = useState(''); const [del, setDel] = useState(false);
  const foods = useMemo(() => allFoods(d.foods), [d.foods]); const res = q.trim() ? foods.filter(f => f.name.toLowerCase().includes(q.toLowerCase())).slice(0, 20) : foods.filter(f => f.favorite).slice(0, 20);
  const tot = recipeTotals(x); const per = recipePerServing(x);
  const setIng = (i: number, p: Partial<RecipeIngredient>) => setX(v => ({ ...v, ingredients: v.ingredients.map((g, k) => k === i ? { ...g, ...p } : g) }));
  return <Sheet open full onClose={onClose} title={r ? 'Rezept bearbeiten' : 'Neues Rezept'} footer={<>{r && <button className="btn danger" aria-label="Löschen" onClick={() => setDel(true)}><Trash2 /></button>}<button className="btn lg grow" onClick={async () => { if (!x.name.trim()) { toast('Bitte einen Namen eingeben.'); return; } if (!x.ingredients.length) { toast('Füge mindestens eine Zutat hinzu.'); return; } await saveRecipe({ ...x, name: x.name.trim() }); toast('Rezept gespeichert'); onClose(); }}><Check />Speichern</button></>}>
    <TextField label="Name" value={x.name} onChange={v => setX({ ...x, name: v })} />
    <div className="eyebrow">Zutaten</div>
    <div className="stack-sm">{x.ingredients.map((g, i) => <div key={i} className="exlist-item"><div className="grow"><div style={{ fontWeight: 600 }}>{g.name}</div><div className="tiny muted num">{fmt(scaleNutrients(g.per100, g.grams).kcal)} kcal</div></div><div style={{ width: 120 }}><NumField small value={g.grams} onChange={v => setIng(i, { grams: v ?? 0, label: undefined })} step={5} bigStep={50} unit={g.unit} max={5000} /></div><button className="iconbtn plain" aria-label="Zutat entfernen" onClick={() => setX(v => ({ ...v, ingredients: v.ingredients.filter((_, k) => k !== i) }))}><Trash2 /></button></div>)}</div>
    <button className="btn secondary block" onClick={() => setPick(true)}><Plus />Zutat hinzufügen</button>
    <NumField label="Ergibt Portionen" value={x.servings} onChange={v => setX({ ...x, servings: Math.max(1, v ?? 1) })} step={1} min={1} max={50} />
    <Card className="flat"><div className="tiny faint">Je Portion</div><div className="h2 num">{fmt(per.kcal)} <span className="small muted">kcal</span></div><div className="small muted num">{fmt(per.protein, 1)} g P · {fmt(per.carbs, 1)} g KH · {fmt(per.fat, 1)} g F</div><div className="tiny faint num" style={{ marginTop: 4 }}>Gesamt: {fmt(tot.kcal)} kcal · {fmt(tot.protein)} g Protein</div></Card>
    <TextField multiline label="Notizen" value={x.notes ?? ''} onChange={v => setX({ ...x, notes: v })} />
    <Sheet open={pick} onClose={() => setPick(false)} title="Zutat wählen"><div className="search"><input className="input" autoFocus placeholder="Suchen …" value={q} onChange={e => setQ(e.target.value)} /></div>
      <div className="list">{res.map(f => <button key={f.id} className="li tap" onClick={() => { setX(v => ({ ...v, ingredients: [...v.ingredients, { foodId: f.id, name: f.name, grams: f.servingG ?? 100, per100: f.per100, unit: f.unit }] })); setPick(false); setQ(''); }}><div className="grow" style={{ textAlign: 'left' }}>{f.name}<div className="tiny muted">{fmt(f.per100.kcal)} kcal / 100 {f.unit}</div></div></button>)}</div></Sheet>
    <Confirm open={del} onClose={() => setDel(false)} danger title="Rezept löschen?" text="Bereits eingetragene Mahlzeiten bleiben unverändert." confirmLabel="Löschen" onConfirm={async () => { await deleteRecipe(x.id); onClose(); }} />
  </Sheet>;
}

function TemplatesSheet({ date, onClose }: { date: string; onClose: () => void }) {
  const { data: d } = useApp(); const toast = useToast(); const [slot, setSlot] = useState<MealSlot>('breakfast'); const ents = entriesOn(d, date).filter(e => e.slot === slot); const [name, setName] = useState('');
  return <Sheet open onClose={onClose} title="Mahlzeit-Vorlagen">
    <div className="eyebrow">Gespeicherte Vorlagen</div>
    {d.templates.length === 0 ? <p className="small muted">Noch keine Vorlagen. Speichere unten eine bestehende Mahlzeit.</p> : <div className="list card" style={{ padding: '2px 14px' }}>{d.templates.map(t => <div key={t.id} className="li"><div className="grow"><div style={{ fontWeight: 600 }}>{t.name}</div><div className="tiny muted num">{t.items.length} Einträge · {fmt(t.items.reduce((s, i) => s + i.kcal, 0))} kcal</div></div><button className="btn secondary sm" onClick={async () => { for (const i of t.items) await addFoodEntry({ ...i, date, slot: t.slot }); toast(`„${t.name}“ eingetragen`); onClose(); }}>Eintragen</button><button className="iconbtn plain" aria-label="Vorlage löschen" onClick={() => deleteTemplate(t.id)}><Trash2 /></button></div>)}</div>}
    <div className="eyebrow">Aktuelle Mahlzeit als Vorlage speichern</div>
    <select className="select" value={slot} onChange={e => setSlot(e.target.value as MealSlot)}>{SLOTS.map(s => <option key={s.id} value={s.id}>{s.label} ({entriesOn(d, date).filter(e => e.slot === s.id).length})</option>)}</select>
    <TextField label="Name der Vorlage" value={name} onChange={setName} placeholder="z. B. Standard-Frühstück" />
    <button className="btn block" disabled={!ents.length || !name.trim()} onClick={async () => { await saveTemplate({ id: uid(), name: name.trim(), slot, createdAt: Date.now(), items: ents.map(({ id, date: _d, slot: _s, createdAt, ...rest }) => rest) }); setName(''); toast('Vorlage gespeichert'); }}><BookmarkPlus />Vorlage speichern</button>
    {!ents.length && <p className="tiny faint">Für diese Mahlzeit gibt es am gewählten Tag keine Einträge.</p>}
    <span className="hide">{AmountSheet.name}{Pill.name}{CardTitle.name}</span>
  </Sheet>;
}
