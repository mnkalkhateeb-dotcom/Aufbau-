import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { LogoMark } from '../ui/Logo';
import { Field, NumField, Seg, TextField, useToast } from '../ui/kit';
import { db } from '../data/db';
import { saveWeight } from '../data/services';
import { useApp } from '../hooks/useData';
import { fmt } from '../lib/units';
import { bmr } from '../lib/nutrition';
import { ageOn } from '../lib/dates';

/** Erststart: Profil bestätigen oder anpassen. Alles ist später in den Einstellungen änderbar. */
export function Onboarding() {
  const { data: d, today } = useApp(); const toast = useToast(); const [step, setStep] = useState(0);
  const [p, setP] = useState(d.profile); const [w, setW] = useState<number | null>(null);
  const age = p.birthDate ? ageOn(p.birthDate, today) : p.ageFallback;
  const finish = async () => {
    await db.profile.put({ ...p, startWeightKg: p.startWeightKg, startDate: p.startDate || today });
    if (w) await saveWeight(today, w);
    await db.settings.update('settings', { onboardingDone: true }); toast('Willkommen bei AUFBAU');
  };
  return <div className="onb">
    <div className="onb-hero"><LogoMark size={64} /><h1 className="h1">AUFBAU</h1><p className="muted">Dein persönlicher Coach für sauberen Muskelaufbau – Training, Ernährung und Fortschritt an einem Ort.</p></div>
    <div className="onb-body">
      {step === 0 && <><div className="card stack">
        <div className="h3">So arbeitet die App</div>
        <ul className="bullets small"><li>Alle Daten bleiben <b>auf deinem Gerät</b> (offline, ohne Konto).</li><li>Empfehlungen sind <b>regelbasiert und nachvollziehbar</b> – zu jeder gibt es ein „Warum?“.</li><li>Kalorien werden nur angepasst, wenn die Datenlage es trägt. Gewichtszunahme gilt nie automatisch als Muskelaufbau.</li><li>Die App ersetzt keine ärztliche Beratung.</li></ul></div>
        <button className="btn lg block" onClick={() => setStep(1)}>Los geht’s<ArrowRight /></button></>}
      {step === 1 && <><div className="card stack">
        <div className="h3">Dein Profil</div><p className="tiny faint">Vorbelegt mit deinen Angaben – ändere, was nicht stimmt.</p>
        <TextField label="Name (optional)" value={p.name} onChange={v => setP({ ...p, name: v })} />
        <Field label="Geburtsdatum (Alter wird automatisch berechnet)"><input className="input" type="date" max={today} value={p.birthDate ?? ''} onChange={e => setP({ ...p, birthDate: e.target.value || undefined })} /></Field>
        {!p.birthDate && <NumField label="Alter (solange kein Geburtsdatum hinterlegt ist)" value={p.ageFallback} onChange={v => v && setP({ ...p, ageFallback: v })} min={14} max={90} unit="Jahre" />}
        <Field label="Geschlecht (für den Grundumsatz)"><Seg value={p.sex} onChange={v => setP({ ...p, sex: v })} options={[{ v: 'male', label: 'Männlich' }, { v: 'female', label: 'Weiblich' }]} /></Field>
        <div className="grid2"><NumField label="Größe" value={p.heightCm} onChange={v => v && setP({ ...p, heightCm: v })} min={120} max={230} unit="cm" /><NumField label="Startgewicht" value={p.startWeightKg} onChange={v => v && setP({ ...p, startWeightKg: v })} step={0.1} decimals={1} min={35} max={200} unit="kg" /></div>
        <div className="grid2"><NumField label="Ziel 1" value={p.goalWeights.first} onChange={v => v && setP({ ...p, goalWeights: { ...p.goalWeights, first: v } })} step={0.5} decimals={1} unit="kg" /><NumField label="Ziel 2" value={p.goalWeights.second} onChange={v => v && setP({ ...p, goalWeights: { ...p.goalWeights, second: v } })} step={0.5} decimals={1} unit="kg" /></div>
        <p className="tiny faint">Grundumsatz (Mifflin-St Jeor): <b className="num">{fmt(bmr({ sex: p.sex, weightKg: p.startWeightKg, heightCm: p.heightCm, age }))} kcal</b></p></div>
        <div className="row"><button className="btn secondary" onClick={() => setStep(0)}>Zurück</button><button className="btn lg grow" onClick={() => setStep(2)}>Weiter<ArrowRight /></button></div></>}
      {step === 2 && <><div className="card stack">
        <div className="h3">Startwert</div><p className="small muted">Trage dein heutiges Gewicht ein, wenn du es kennst – oder später beim ersten Wiegen. Fehlende Werte werden nie als 0 gewertet.</p>
        <NumField label="Gewicht heute (optional)" value={w} onChange={setW} step={0.1} decimals={1} min={30} max={250} unit="kg" placeholder="z. B. 65,0" />
        <Field label="Start der Aufbauphase"><input className="input" type="date" value={p.startDate} max={today} onChange={e => e.target.value && setP({ ...p, startDate: e.target.value })} /></Field>
        <p className="tiny faint">Startziel: 2.800 kcal · 140 g Protein · 380 g Kohlenhydrate · 80 g Fett. Die App berechnet daraus dynamisch Vorschläge und passt nur mit Begründung an.</p></div>
        <div className="row"><button className="btn secondary" onClick={() => setStep(1)}>Zurück</button><button className="btn lg grow" onClick={finish}><Check />Starten</button></div></>}
    </div></div>;
}
