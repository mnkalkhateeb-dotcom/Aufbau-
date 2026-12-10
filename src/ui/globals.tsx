import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Check, Scale as ScaleIcon, Moon, Trash2 } from 'lucide-react';
import { useApp } from '../hooks/useData';
import { Field, NumField, Scale, Sheet, TextField, useToast, cx } from './kit';
import { deleteWeight, saveCheckIn, saveWeight, skipCheckIn } from '../data/services';
import { fmt, fmtSigned } from '../lib/units';
import { addDays, fmtDateLong } from '../lib/dates';
import { MUSCLES } from '../data/exercises';
import { checkinOn } from '../lib/derive';
import type { MuscleId } from '../data/types';

interface UIApi { openWeight: (date?: string) => void; openCheckIn: (date?: string) => void }
const U = createContext<UIApi>({ openWeight() {}, openCheckIn() {} });
export const useUI = () => useContext(U);

export function UIProvider({ children }: { children: ReactNode }) {
  const [w, setW] = useState<string | null>(null); const [c, setC] = useState<string | null>(null);
  const api = useMemo<UIApi>(() => ({ openWeight: d => setW(d ?? ''), openCheckIn: d => setC(d ?? '') }), []);
  return <U.Provider value={api}>{children}{w !== null && <WeightSheet date={w} onClose={() => setW(null)} />}{c !== null && <CheckInSheet date={c} onClose={() => setC(null)} />}</U.Provider>;
}
function DatePick({ value, onChange, max }: { value: string; onChange: (v: string) => void; max: string }) {
  return <Field label="Datum"><input className="input" type="date" value={value} max={max} onChange={e => e.target.value && onChange(e.target.value)} /></Field>;
}
export function WeightSheet({ date: d0, onClose }: { date: string; onClose: () => void }) {
  const { data, today } = useApp(); const toast = useToast(); const [date, setDate] = useState(d0 || today);
  const existing = data.weights.find(w => w.date === date); const prev = [...data.weights].filter(w => w.date < date).pop();
  const [kg, setKg] = useState<number | null>(existing?.kg ?? prev?.kg ?? data.profile.startWeightKg);
  useEffect(() => { setKg(data.weights.find(w => w.date === date)?.kg ?? prev?.kg ?? data.profile.startWeightKg); }, [date]); // eslint-disable-line
  const delta = kg !== null && prev ? kg - prev.kg : null;
  const save = async () => { if (kg === null) return; try { await saveWeight(date, kg); toast(existing ? 'Gewicht korrigiert' : 'Gewicht gespeichert'); onClose(); } catch { toast('Bitte ein plausibles Gewicht eingeben.'); } };
  return <Sheet open onClose={onClose} title="Gewicht eintragen" footer={<>{existing && <button className="btn danger" aria-label="Eintrag löschen" onClick={async () => { await deleteWeight(date); toast('Eintrag gelöscht', { label: 'Rückgängig', run: () => saveWeight(date, existing.kg) }); onClose(); }}><Trash2 /></button>}<button className="btn lg grow" disabled={kg === null} onClick={save}><Check />Speichern</button></>}>
    <NumField value={kg} onChange={setKg} step={0.1} decimals={1} min={20} max={400} unit="kg" autoFocus />
    <div className="row wrap" style={{ justifyContent: 'center', gap: 8 }}>{[-0.5, -0.2, 0.2, 0.5].map(s => <button key={s} className="chip" onClick={() => setKg(Math.round(((kg ?? 65) + s) * 10) / 10)}>{fmtSigned(s, 1)}</button>)}</div>
    {delta !== null && prev && <div className="insight"><ScaleIcon /><span>{fmtSigned(delta, 1)} kg gegenüber {fmtDateLong(prev.date)} ({fmt(prev.kg, 1)} kg). Einzelne Tageswerte schwanken durch Wasser und Salz – entscheidend ist der Wochentrend.</span></div>}
    {!delta && <div className="insight"><ScaleIcon /><span>Am besten morgens nach dem Toilettengang und vor dem Frühstück wiegen – immer unter denselben Bedingungen.</span></div>}
    <DatePick value={date} onChange={setDate} max={today} />
    {existing && <p className="tiny faint">Für diesen Tag besteht bereits ein Eintrag ({fmt(existing.kg, 1)} kg). Speichern korrigiert ihn.</p>}
  </Sheet>;
}
export function CheckInSheet({ date: d0, onClose }: { date: string; onClose: () => void }) {
  const { data, today } = useApp(); const toast = useToast(); const [date, setDate] = useState(d0 || today);
  const ex = checkinOn(data, date); const w = data.weights.find(x => x.date === date);
  const [f, setF] = useState(() => init(ex, w?.kg)); useEffect(() => { setF(init(checkinOn(data, date), data.weights.find(x => x.date === date)?.kg)); }, [date]); // eslint-disable-line
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(s => ({ ...s, [k]: v }));
  const last = [...data.weights].filter(x => x.date < date).pop();
  const save = async () => {
    await saveCheckIn({ date, weightKg: f.weight ?? undefined, sleepHours: f.sleep ?? undefined, sleepQuality: f.sq, recovery: f.rec, soreness: f.sore, soreMuscles: f.sore && f.sore >= 2 ? f.muscles : undefined, energy: f.en, stress: f.st, pain: f.pain, painNote: f.pain ? f.painNote : undefined, steps: f.steps ?? undefined });
    toast('Check-in gespeichert'); onClose();
  };
  return <Sheet open full onClose={onClose} title={date === today ? 'Check-in' : `Check-in · ${fmtDateLong(date)}`}
    footer={<><button className="btn secondary" onClick={async () => { await skipCheckIn(date); toast('Übersprungen – du kannst ihn jederzeit nachholen.'); onClose(); }}>Überspringen</button><button className="btn grow lg" onClick={save}><Check />Speichern</button></>}>
    <div className="card flat"><div className="eyebrow" style={{ marginBottom: 10 }}>Wie viel wiegst du heute Morgen?</div><NumField value={f.weight} onChange={v => set('weight', v)} step={0.1} decimals={1} min={20} max={400} unit="kg" placeholder={last ? fmt(last.kg, 1) : '–'} /><p className="tiny faint" style={{ marginTop: 8 }}>Nach dem Toilettengang, vor dem Frühstück. Leer lassen, wenn du dich nicht gewogen hast.</p></div>
    <NumField label="Wie viele Stunden hast du geschlafen?" value={f.sleep} onChange={v => set('sleep', v)} step={0.25} decimals={2} min={0} max={16} unit="h" placeholder="–" />
    <Field label="Wie gut hast du geschlafen?"><Scale value={f.sq} onChange={v => set('sq', v)} labels={['schlecht', 'sehr gut']} /></Field>
    <Field label="Wie erholt fühlst du dich?"><Scale value={f.rec} onChange={v => set('rec', v)} labels={['erschöpft', 'topfit']} /></Field>
    <Field label="Wie stark ist dein Muskelkater?"><Scale value={f.sore} onChange={v => set('sore', v)} labels={['keiner', 'stark']} /></Field>
    {!!f.sore && f.sore >= 2 && <Field label="Welche Muskelgruppen sind betroffen?"><div className="chips">{MUSCLES.map(m => <button key={m.id} className={cx('chip', f.muscles.includes(m.id) && 'on')} onClick={() => set('muscles', f.muscles.includes(m.id) ? f.muscles.filter(x => x !== m.id) : [...f.muscles, m.id])}>{m.label}</button>)}</div></Field>}
    <Field label="Wie hoch ist dein Energielevel?"><Scale value={f.en} onChange={v => set('en', v)} labels={['leer', 'voller Energie']} /></Field>
    <Field label="Wie hoch ist dein Stresslevel?"><Scale value={f.st} onChange={v => set('st', v)} labels={['entspannt', 'sehr hoch']} /></Field>
    <div className="spread card flat"><div><div className="h3">Schmerzen oder Beschwerden?</div><div className="tiny faint">Dann empfehle ich heute keine Steigerungen.</div></div><button role="switch" aria-checked={f.pain} className={cx('switch', f.pain && 'on')} onClick={() => set('pain', !f.pain)} aria-label="Schmerzen" /></div>
    {f.pain && <TextField label="Wo und wie stark?" value={f.painNote} onChange={v => set('painNote', v)} placeholder="z. B. linke Schulter beim Drücken" />}
    <NumField label="Schritte (optional)" value={f.steps} onChange={v => set('steps', v)} step={500} min={0} max={100000} placeholder="–" />
    <DatePick value={date} onChange={setDate} max={today} />
    {ex && !ex.skipped && <p className="tiny faint center"><Moon style={{ width: 14, display: 'inline' }} /> Du bearbeitest einen vorhandenen Check-in – frühere Tage kannst du jederzeit ergänzen.</p>}
  </Sheet>;
}
function init(c?: ReturnType<typeof checkinOn>, w?: number) {
  return { weight: (w ?? c?.weightKg ?? null) as number | null, sleep: (c?.sleepHours ?? null) as number | null, sq: c?.sleepQuality, rec: c?.recovery, sore: c?.soreness, muscles: (c?.soreMuscles ?? []) as MuscleId[], en: c?.energy, st: c?.stress, pain: !!c?.pain, painNote: c?.painNote ?? '', steps: (c?.steps ?? null) as number | null };
}
void addDays;
