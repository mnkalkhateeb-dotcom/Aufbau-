import { useEffect, useMemo, useRef, useState } from 'react';
import { Barcode, BookOpen, Camera, Check, Clock, Globe, Heart, Plus, Search, Star, Zap, ChefHat, Trash2 } from 'lucide-react';
import { useApp } from '../hooks/useData';
import { Card, Confirm, Empty, Field, NumField, Pill, Seg, Sheet, TextField, useToast, cx } from '../ui/kit';
import { addFoodEntry, deleteFood, saveFood, savePhoto, toggleFavorite } from '../data/services';
import { allFoods, offByBarcode, offSearch, recentFoods, recentMap, recipePerServing, searchFoods, slotLabel, SLOTS } from '../lib/meals';
import { scaleNutrients } from '../lib/nutrition';
import { fmt, uid } from '../lib/units';
import type { Food, MealSlot, Nutrients, Recipe } from '../data/types';
import { shrinkImage } from '../ui/Photo';

const per = (n: Nutrients) => `${fmt(n.kcal)} kcal · ${fmt(n.protein, 1)} g P · ${fmt(n.carbs, 1)} g KH · ${fmt(n.fat, 1)} g F`;

/** Menge wählen und eintragen. Roh/gekocht-Paare lassen sich umschalten – die Grammangabe bezieht sich immer auf den gewählten Zustand. */
export function AmountSheet({ food, date, slot, onClose, onDone }: { food: Food; date: string; slot: MealSlot; onClose: () => void; onDone: () => void }) {
  const { data: d } = useApp(); const toast = useToast();
  const [cur, setCur] = useState(food); const pair = cur.pairId ? allFoods(d.foods).find(f => f.id === cur.pairId) : undefined;
  const [amt, setAmt] = useState<number | null>(cur.servingG ?? 100); const [sl, setSl] = useState(slot); const [mode, setMode] = useState<'g' | 'portion'>('g'); const [portions, setPortions] = useState<number | null>(1);
  const grams = mode === 'g' ? amt ?? 0 : (portions ?? 0) * (cur.servingG ?? 100);
  const n = scaleNutrients(cur.per100, grams);
  const switchState = () => { if (!pair) return; const ratio = cur.state === 'roh' ? (cur.cookFactor ?? 1) : (pair.cookFactor ? 1 / pair.cookFactor : 1); setCur(pair); setAmt(a => a ? Math.round(a * ratio) : a); };
  const add = async () => {
    if (!grams) { toast('Bitte eine Menge eingeben.'); return; }
    await addFoodEntry({ date, slot: sl, name: cur.name + (cur.brand ? ` (${cur.brand})` : ''), amount: grams, unit: cur.unit, foodId: cur.id, ...n });
    if (cur.source !== 'builtin' && !d.foods.some(f => f.id === cur.id)) await saveFood(cur);
    toast(`${cur.name} eingetragen`); onDone();
  };
  return <Sheet open onClose={onClose} title={cur.name} footer={<button className="btn lg block" onClick={add}><Check />Zu {slotLabel(sl)} hinzufügen</button>}>
    <div className="small muted">{cur.brand ? cur.brand + ' · ' : ''}pro 100 {cur.unit}: {per(cur.per100)}{cur.source === 'builtin' ? ' · Richtwert' : cur.source === 'off' ? ' · Open Food Facts' : ''}</div>
    {pair && <Field label="Zustand"><Seg value={cur.state ?? 'roh'} onChange={switchState} options={[{ v: 'roh', label: 'Roh' }, { v: 'gekocht', label: 'Gekocht' }]} /></Field>}
    {pair && <p className="tiny faint">Die Menge bezieht sich auf das {cur.state === 'roh' ? 'Rohgewicht (vor dem Kochen)' : 'gekochte Gewicht'}. Beim Umschalten wird sie umgerechnet.</p>}
    {cur.servingG && <Seg value={mode} onChange={setMode} options={[{ v: 'g', label: cur.unit === 'ml' ? 'Milliliter' : 'Gramm' }, { v: 'portion', label: cur.servingName ?? 'Portion' }]} />}
    {mode === 'g' ? <NumField label={cur.unit === 'ml' ? 'Menge (ml)' : 'Menge (g)'} value={amt} onChange={setAmt} step={5} bigStep={50} min={0} max={5000} decimals={0} unit={cur.unit} autoFocus /> : <NumField label="Anzahl Portionen" value={portions} onChange={setPortions} step={0.5} decimals={1} min={0} max={50} />}
    <Card className="flat"><div className="grid2" style={{ gap: 10 }}>
      <div><div className="tiny faint">Kalorien</div><div className="h2 num">{fmt(n.kcal)}<span className="small muted"> kcal</span></div></div>
      <div><div className="tiny faint">Protein</div><div className="h2 num">{fmt(n.protein, 1)}<span className="small muted"> g</span></div></div>
      <div><div className="tiny faint">Kohlenhydrate</div><div className="h3 num">{fmt(n.carbs, 1)} g</div></div>
      <div><div className="tiny faint">Fett</div><div className="h3 num">{fmt(n.fat, 1)} g</div></div></div>
      {(n.fiber || n.sugar || n.satFat || n.salt) ? <div className="tiny muted" style={{ marginTop: 8 }}>Ballaststoffe {fmt(n.fiber ?? 0, 1)} g · Zucker {fmt(n.sugar ?? 0, 1)} g · ges. Fett {fmt(n.satFat ?? 0, 1)} g · Salz {fmt(n.salt ?? 0, 2)} g</div> : null}</Card>
    <Field label="Mahlzeit"><select className="select" value={sl} onChange={e => setSl(e.target.value as MealSlot)}>{SLOTS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}</select></Field>
  </Sheet>;
}

export function FoodEditor({ food, onClose, onSaved, barcode }: { food?: Food; onClose: () => void; onSaved?: (f: Food) => void; barcode?: string }) {
  const toast = useToast(); const [f, setF] = useState<Food>(food ?? { id: 'c-' + uid(), name: '', unit: 'g', per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 }, source: 'custom', createdAt: Date.now(), barcode });
  const [del, setDel] = useState(false); const set = (k: keyof Nutrients, v: number | null) => setF(x => ({ ...x, per100: { ...x.per100, [k]: v ?? 0 } }));
  const sum = f.per100.protein * 4 + f.per100.carbs * 4 + f.per100.fat * 9; const off = f.per100.kcal > 0 && Math.abs(sum - f.per100.kcal) > Math.max(40, f.per100.kcal * 0.25);
  const save = async () => { if (!f.name.trim()) { toast('Bitte einen Namen eingeben.'); return; } if (f.per100.kcal < 0) { toast('Kalorien dürfen nicht negativ sein.'); return; } const out = { ...f, name: f.name.trim(), source: f.source === 'builtin' ? 'custom' as const : f.source }; await saveFood(out); toast('Lebensmittel gespeichert'); onSaved?.(out); onClose(); };
  return <Sheet open full onClose={onClose} title={food ? 'Lebensmittel bearbeiten' : 'Eigenes Lebensmittel'} footer={<>{food && food.source !== 'builtin' && <button className="btn danger" aria-label="Löschen" onClick={() => setDel(true)}><Trash2 /></button>}<button className="btn lg grow" onClick={save}><Check />Speichern</button></>}>
    <TextField label="Name" value={f.name} onChange={v => setF({ ...f, name: v })} /><TextField label="Marke (optional)" value={f.brand ?? ''} onChange={v => setF({ ...f, brand: v || undefined })} />
    <Seg value={f.unit} onChange={u => setF({ ...f, unit: u })} options={[{ v: 'g', label: 'pro 100 g' }, { v: 'ml', label: 'pro 100 ml' }]} />
    <div className="grid2"><NumField label="Kalorien (kcal)" value={f.per100.kcal} onChange={v => set('kcal', v)} decimals={0} max={1000} /><NumField label="Protein (g)" value={f.per100.protein} onChange={v => set('protein', v)} step={0.5} decimals={1} max={100} />
      <NumField label="Kohlenhydrate (g)" value={f.per100.carbs} onChange={v => set('carbs', v)} step={0.5} decimals={1} max={100} /><NumField label="Fett (g)" value={f.per100.fat} onChange={v => set('fat', v)} step={0.5} decimals={1} max={100} />
      <NumField label="Ballaststoffe (g)" value={f.per100.fiber ?? 0} onChange={v => set('fiber', v)} step={0.5} decimals={1} max={100} /><NumField label="Zucker (g)" value={f.per100.sugar ?? 0} onChange={v => set('sugar', v)} step={0.5} decimals={1} max={100} />
      <NumField label="Ges. Fett (g)" value={f.per100.satFat ?? 0} onChange={v => set('satFat', v)} step={0.5} decimals={1} max={100} /><NumField label="Salz (g)" value={f.per100.salt ?? 0} onChange={v => set('salt', v)} step={0.1} decimals={2} max={100} /></div>
    {off && <p className="tiny" style={{ color: 'var(--warn)' }}>Hinweis: Aus Protein, Kohlenhydraten und Fett ergeben sich rechnerisch ca. {fmt(sum)} kcal – bitte Werte prüfen.</p>}
    <div className="grid2"><NumField label="Portionsgröße (optional)" value={f.servingG ?? null} onChange={v => setF({ ...f, servingG: v || undefined, servingName: v ? `1 Portion (${v} ${f.unit})` : undefined })} unit={f.unit} /><TextField label="Barcode (optional)" value={f.barcode ?? ''} onChange={v => setF({ ...f, barcode: v.replace(/\D/g, '') || undefined })} /></div>
    <Confirm open={del} onClose={() => setDel(false)} danger title="Lebensmittel löschen?" text="Bereits eingetragene Mahlzeiten bleiben unverändert." confirmLabel="Löschen" onConfirm={async () => { await deleteFood(f.id); onClose(); }} />
  </Sheet>;
}

function Scanner({ onCode, onClose }: { onCode: (c: string) => void; onClose: () => void }) {
  const vid = useRef<HTMLVideoElement>(null); const [err, setErr] = useState(''); const [man, setMan] = useState('');
  useEffect(() => {
    let stop: (() => void) | undefined; let dead = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Kamera wird von diesem Browser nicht unterstützt.');
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        const ctl = await reader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } } }, vid.current!, (res) => { if (res && !dead) { dead = true; ctl.stop(); onCode(res.getText()); } });
        stop = () => ctl.stop(); if (dead) ctl.stop();
      } catch (e: any) { setErr(e?.name === 'NotAllowedError' ? 'Kein Kamerazugriff erlaubt. Du kannst die Nummer unten manuell eingeben.' : (e?.message ?? 'Kamera nicht verfügbar.') + ' Gib die Nummer manuell ein.'); }
    })();
    return () => { dead = true; stop?.(); };
  }, []);
  return <Sheet open onClose={onClose} title="Barcode scannen">
    <div className="scanbox"><video ref={vid} muted playsInline />{!err && <div className="scanline" />}</div>
    {err ? <p className="small" style={{ color: 'var(--warn)' }}>{err}</p> : <p className="tiny faint center">Halte den Strichcode ruhig in den Rahmen.</p>}
    <div className="row"><div className="grow"><TextField label="Oder Nummer eingeben" value={man} onChange={v => setMan(v.replace(/\D/g, ''))} placeholder="EAN, z. B. 4001234567890" /></div><button className="btn" style={{ alignSelf: 'flex-end' }} disabled={man.length < 8} onClick={() => onCode(man)}>Suchen</button></div>
  </Sheet>;
}

/** Hauptdialog zum Hinzufügen: Suche, Zuletzt, Favoriten, Rezepte, Schnell, Barcode, Foto. */
export function AddFoodSheet({ date, slot, onClose, onPickRecipe }: { date: string; slot: MealSlot; onClose: () => void; onPickRecipe: (r: Recipe) => void }) {
  const { data: d } = useApp(); const toast = useToast(); const [tab, setTab] = useState<'suche' | 'zuletzt' | 'fav' | 'rezepte' | 'schnell'>('suche');
  const [q, setQ] = useState(''); const [pick, setPick] = useState<Food | null>(null); const [edit, setEdit] = useState<{ barcode?: string } | null>(null); const [scan, setScan] = useState(false);
  const [online, setOnline] = useState<Food[] | null>(null); const [busy, setBusy] = useState(false); const [photo, setPhoto] = useState(false);
  const foods = useMemo(() => allFoods(d.foods), [d.foods]); const rec = useMemo(() => recentMap(d.foodLog), [d.foodLog]);
  const results = useMemo(() => searchFoods(foods, q, rec), [foods, q, rec]);
  const lookup = async (code: string) => {
    setScan(false); const local = foods.find(f => f.barcode === code); if (local) { setPick(local); return; }
    if (!d.settings.onlineFood) { toast('Nicht gefunden. Online-Abfrage ist aus – aktiviere sie in den Einstellungen oder lege das Produkt selbst an.'); setEdit({ barcode: code }); return; }
    setBusy(true); try { const f = await offByBarcode(code); if (f) setPick(f); else { toast('Produkt nicht in Open Food Facts – bitte selbst anlegen.'); setEdit({ barcode: code }); } } catch { toast('Keine Verbindung zu Open Food Facts.'); } setBusy(false);
  };
  const searchOnline = async () => { setBusy(true); try { setOnline(await offSearch(q)); } catch { toast('Keine Verbindung zu Open Food Facts.'); } setBusy(false); };
  const row = (f: Food) => <div key={f.id} className="li"><button className="grow tap" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => setPick(f)}><div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{f.name}</div><div className="tiny muted">{f.brand ? f.brand + ' · ' : ''}{fmt(f.per100.kcal)} kcal · {fmt(f.per100.protein, 1)} g P / 100 {f.unit}</div></button>
    <button className={cx('iconbtn plain', f.favorite && 'on')} aria-label={f.favorite ? 'Favorit entfernen' : 'Als Favorit merken'} onClick={() => toggleFavorite(f)}><Star fill={f.favorite ? 'currentColor' : 'none'} /></button></div>;
  const list = tab === 'suche' ? results : tab === 'zuletzt' ? recentFoods(d.foodLog, foods) : foods.filter(f => f.favorite);
  return <>
    <Sheet open full onClose={onClose} title={`Hinzufügen · ${slotLabel(slot)}`}>
      <Seg scroll value={tab} onChange={setTab} options={[{ v: 'suche', label: 'Suche' }, { v: 'zuletzt', label: 'Zuletzt' }, { v: 'fav', label: 'Favoriten' }, { v: 'rezepte', label: 'Rezepte' }, { v: 'schnell', label: 'Schnell' }]} />
      {tab === 'suche' && <div className="search"><Search /><input className="input" autoFocus placeholder="Lebensmittel suchen …" value={q} onChange={e => { setQ(e.target.value); setOnline(null); }} /></div>}
      {(tab === 'suche' || tab === 'zuletzt' || tab === 'fav') && <>
        <div className="row wrap" style={{ gap: 8 }}><button className="btn secondary sm" onClick={() => setScan(true)}><Barcode />Barcode</button><button className="btn secondary sm" onClick={() => setEdit({})}><Plus />Eigenes Lebensmittel</button><button className="btn secondary sm" onClick={() => setPhoto(true)}><Camera />Foto-Schätzung</button></div>
        {list.length ? <div className="list card" style={{ padding: '2px 14px' }}>{list.map(row)}</div>
          : tab === 'suche' ? (q ? <Empty icon={<Search />} title="Nichts gefunden" text="Versuche einen anderen Suchbegriff, lege ein eigenes Lebensmittel an oder nutze die Schnell-Eingabe." /> : <p className="small muted center" style={{ padding: 24 }}>Tippe, um die eingebaute Datenbank (Richtwerte) und deine eigenen Lebensmittel zu durchsuchen.</p>)
          : tab === 'zuletzt' ? <Empty icon={<Clock />} title="Noch nichts zuletzt gegessen" text="Hier erscheinen deine zuletzt eingetragenen Lebensmittel." /> : <Empty icon={<Heart />} title="Keine Favoriten" text="Tippe in der Suche auf den Stern, um ein Lebensmittel zu merken." />}
        {tab === 'suche' && q.trim().length >= 3 && (d.settings.onlineFood ? <><button className="btn secondary block" disabled={busy} onClick={searchOnline}><Globe />{busy ? 'Suche …' : 'Auch in Open Food Facts suchen'}</button>{online && (online.length ? <div className="list card" style={{ padding: '2px 14px' }}>{online.map(row)}</div> : <p className="small muted center">Keine Treffer online.</p>)}<p className="tiny faint">Dabei wird dein Suchbegriff an openfoodfacts.org gesendet – sonst nichts.</p></> : <p className="tiny faint">Online-Suche (Open Food Facts) ist aus. Du kannst sie in Einstellungen → Datenschutz aktivieren.</p>)}
      </>}
      {tab === 'rezepte' && (d.recipes.length ? <div className="list card" style={{ padding: '2px 14px' }}>{d.recipes.map(r => <button key={r.id} className="li tap" onClick={() => onPickRecipe(r)}><div className="ico"><ChefHat /></div><div className="grow" style={{ textAlign: 'left' }}><div style={{ fontWeight: 600 }}>{r.name}</div><div className="tiny muted">{per(recipePerServing(r))} / Portion</div></div></button>)}</div> : <Empty icon={<BookOpen />} title="Keine Rezepte" text="Lege Rezepte im Ernährungs-Tab unter „Rezepte“ an." />)}
      {tab === 'schnell' && <QuickEntry date={date} slot={slot} onDone={onClose} />}
      {busy && <div className="tiny faint center">Lade …</div>}
    </Sheet>
    {pick && <AmountSheet food={pick} date={date} slot={slot} onClose={() => setPick(null)} onDone={() => { setPick(null); onClose(); }} />}
    {edit && <FoodEditor barcode={edit.barcode} onClose={() => setEdit(null)} onSaved={f => setPick(f)} />}
    {scan && <Scanner onCode={lookup} onClose={() => setScan(false)} />}
    {photo && <PhotoEstimate date={date} slot={slot} onClose={() => setPhoto(false)} onDone={() => { setPhoto(false); onClose(); }} />}
  </>;
}

export function QuickEntry({ date, slot, onDone }: { date: string; slot: MealSlot; onDone: () => void }) {
  const toast = useToast(); const [name, setName] = useState(''); const [k, setK] = useState<number | null>(null); const [p, setP] = useState<number | null>(null); const [c, setC] = useState<number | null>(null); const [f, setF] = useState<number | null>(null);
  const add = async () => { if (!k) { toast('Bitte mindestens die Kalorien eingeben.'); return; } await addFoodEntry({ date, slot, name: name.trim() || 'Schnell-Eintrag', amount: 1, unit: 'Portion', kcal: k, protein: p ?? 0, carbs: c ?? 0, fat: f ?? 0, quick: true }); toast('Eingetragen'); onDone(); };
  return <div className="stack"><p className="small muted">Für Restaurant, Kantine oder Schätzungen – nur Kalorien sind Pflicht; fehlende Makros zählen als 0 g.</p><TextField label="Bezeichnung" value={name} onChange={setName} placeholder="z. B. Pizza im Restaurant" />
    <div className="grid2"><NumField label="Kalorien (kcal)" value={k} onChange={setK} step={10} bigStep={100} max={5000} /><NumField label="Protein (g)" value={p} onChange={setP} max={500} /><NumField label="Kohlenhydrate (g)" value={c} onChange={setC} max={800} /><NumField label="Fett (g)" value={f} onChange={setF} max={500} /></div>
    <button className="btn lg block" onClick={add}><Plus />Eintragen</button></div>;
}

/** Foto als Gedächtnisstütze – die Werte schätzt der Nutzer selbst, die App erkennt nichts automatisch. */
function PhotoEstimate({ date, slot, onClose, onDone }: { date: string; slot: MealSlot; onClose: () => void; onDone: () => void }) {
  const toast = useToast(); const [blob, setBlob] = useState<Blob | null>(null); const [url, setUrl] = useState(''); const [name, setName] = useState('Mahlzeit (Schätzung)');
  const [k, setK] = useState<number | null>(null); const [p, setP] = useState<number | null>(null); const [c, setC] = useState<number | null>(null); const [f, setF] = useState<number | null>(null);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const add = async () => { if (!k) { toast('Bitte geschätzte Kalorien eingeben.'); return; } let photoId: string | undefined; if (blob) photoId = await savePhoto({ date, view: 'meal', blob, note: name }); await addFoodEntry({ date, slot, name, amount: 1, unit: 'Portion', kcal: k, protein: p ?? 0, carbs: c ?? 0, fat: f ?? 0, estimate: true, quick: true, photoId }); toast('Schätzung eingetragen'); onDone(); };
  return <Sheet open onClose={onClose} title="Foto-Schätzung" footer={<button className="btn lg block" onClick={add}><Check />Eintragen (Schätzung)</button>}>
    <p className="small muted">Die App erkennt Essen nicht automatisch. Mach ein Foto als Erinnerung und schätze die Werte selbst – der Eintrag wird als <b>Schätzung</b> markiert.</p>
    <label className="btn secondary block"><Camera />{url ? 'Anderes Foto' : 'Foto aufnehmen'}<input type="file" accept="image/*" capture="environment" hidden onChange={async e => { const fl = e.target.files?.[0]; if (!fl) return; const b = await shrinkImage(fl); setBlob(b); setUrl(URL.createObjectURL(b)); }} /></label>
    {url && <img src={url} alt="Mahlzeit" style={{ width: '100%', borderRadius: 14, maxHeight: 220, objectFit: 'cover' }} />}
    <TextField label="Bezeichnung" value={name} onChange={setName} />
    <div className="grid2"><NumField label="Kalorien (geschätzt)" value={k} onChange={setK} step={10} bigStep={100} max={5000} /><NumField label="Protein (g)" value={p} onChange={setP} max={500} /><NumField label="Kohlenhydrate (g)" value={c} onChange={setC} max={800} /><NumField label="Fett (g)" value={f} onChange={setF} max={500} /></div>
    <span className="hide"><Pill>{Zap.name}</Pill></span>
  </Sheet>;
}
