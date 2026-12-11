import { useState } from 'react';
import { Calculator, Check, ListChecks, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { CheckinCard } from './Checkin';
import { resetAdjust } from '../data/actions';
import { setState, useStore } from '../data/store';
import { CheckItem, Profile, dateKey, defaultChecklist, defaultProfile, uid } from '../data/model';
import { ACTIVITY, calculate } from '../lib/calories';
import { Card, CardTitle, Field, NumField, PageHead, Seg, cx } from '../ui/kit';
import { fmt } from '../lib/units';

export function Ernaehrung() {
  return <div className="page"><PageHead eyebrow="Ernährung" title="Bedarf & Checkliste" /><Checklist /><CheckinCard force /><Rechner /></div>;
}

function Checklist() {
  const s = useStore(); const today = dateKey(); const items = s.checklist ?? defaultChecklist(); const done = new Set(s.checks?.[today] ?? []);
  const [edit, setEdit] = useState(false); const [neu, setNeu] = useState('');
  const toggle = (id: string) => setState(st => { const cur = new Set(st.checks?.[today] ?? []); cur.has(id) ? cur.delete(id) : cur.add(id); return { ...st, checks: { ...st.checks, [today]: [...cur] } }; });
  const setItems = (f: (l: CheckItem[]) => CheckItem[]) => setState(st => ({ ...st, checklist: f(st.checklist ?? defaultChecklist()) }));
  const n = items.filter(i => done.has(i.id)).length;
  return <Card>
    <CardTitle icon={<ListChecks size={15} />} right={<button className="linkbtn" onClick={() => setEdit(!edit)}>{edit ? 'Fertig' : <><Pencil size={15} />Bearbeiten</>}</button>}>Heute · {n} von {items.length}</CardTitle>
    <div className="list">{items.map(i => <div className="li" key={i.id}>
      {edit ? <><input className="input grow" value={i.label} onChange={e => setItems(l => l.map(x => (x.id === i.id ? { ...x, label: e.target.value } : x)))} aria-label="Punkt umbenennen" />
        <button className="iconbtn plain" onClick={() => setItems(l => l.filter(x => x.id !== i.id))} aria-label="Punkt löschen"><Trash2 /></button></>
        : <button className="row grow" style={{ textAlign: 'left' }} onClick={() => toggle(i.id)} role="checkbox" aria-checked={done.has(i.id)}>
          <span className={cx('checkbox', done.has(i.id) && 'on')}>{done.has(i.id) && <Check size={16} />}</span>
          <span className={cx('grow', done.has(i.id) && 'faint')} style={done.has(i.id) ? { textDecoration: 'line-through' } : undefined}>{i.label}</span></button>}
    </div>)}</div>
    {edit && <div className="row" style={{ marginTop: 10 }}><input className="input grow" value={neu} onChange={e => setNeu(e.target.value)} placeholder="Neuer Punkt" aria-label="Neuer Punkt" />
      <button className="btn" disabled={!neu.trim()} onClick={() => { setItems(l => [...l, { id: uid(), label: neu.trim() }]); setNeu(''); }}><Plus /></button></div>}
    {!edit && <p className="tiny faint" style={{ marginTop: 8 }}>Wird jeden Tag automatisch zurückgesetzt.</p>}
  </Card>;
}

function Rechner() {
  const s = useStore(); const p = s.profile ?? defaultProfile(); const adj = s.kcalAdjust ?? 0; const r = calculate(p, adj); const lastAdj = s.adjustLog?.[s.adjustLog.length - 1];
  const up = (patch: Partial<Profile>) => setState(st => ({ ...st, profile: { ...(st.profile ?? defaultProfile()), ...patch } }));
  return <Card>
    <CardTitle icon={<Calculator size={15} />}>Kalorien- und Makrorechner</CardTitle>
    <div className="target stack-sm" style={{ marginBottom: 14 }}>
      <div className="spread"><span className="muted small">Dein Tagesziel</span><b style={{ fontSize: 26 }}>{fmt(r.kcal)} kcal</b></div>
      <div className="grid3 center">
        <div><b>{r.protein} g</b><div className="tiny faint">Protein</div></div>
        <div><b>{r.carbs} g</b><div className="tiny faint">Kohlenhydrate</div></div>
        <div><b>{r.fat} g</b><div className="tiny faint">Fett</div></div>
      </div>
      <span className="tiny muted">Grundumsatz {fmt(r.bmr)} kcal · Gesamtbedarf {fmt(r.tdee)} kcal{p.goal === 'aufbau' ? ' · +300 kcal für Aufbau' : p.goal === 'definieren' ? ' · −500 kcal zum Definieren' : ''}</span>
      {r.warning && <span className="tiny" style={{ color: 'var(--warn)' }}>{r.warning}</span>}
      {adj !== 0 && <div className="spread"><span className="tiny">Angepasst nach deinen Check-ins: <b>{adj > 0 ? '+' : '−'}{Math.abs(adj)} kcal</b>{lastAdj ? ` (zuletzt ${lastAdj.date.split('-').reverse().join('.')})` : ''}</span><button className="linkbtn" onClick={resetAdjust}><RotateCcw size={14} />Zurücksetzen</button></div>}
    </div>
    <div className="stack">
      <Field label="Check-in-Rhythmus" hint="So oft fragt dich die App nach deinem Gewicht und passt das Kalorienziel an."><Seg value={s.checkinEvery ?? 14} onChange={v => setState(st => ({ ...st, checkinEvery: v }))} options={[{ v: 14, label: 'Alle 2 Wochen' }, { v: 30, label: 'Monatlich' }]} /></Field>
      <Field label="Ziel"><Seg value={p.goal} onChange={v => up({ goal: v })} options={[{ v: 'aufbau', label: 'Aufbau' }, { v: 'halten', label: 'Halten' }, { v: 'definieren', label: 'Definieren' }]} /></Field>
      <Field label="Geschlecht"><Seg value={p.sex} onChange={v => up({ sex: v })} options={[{ v: 'm', label: 'Männlich' }, { v: 'w', label: 'Weiblich' }]} /></Field>
      <div className="grid2">
        <NumField small label="Gewicht (aus Check-in)" unit="kg" value={p.weightKg} step={0.5} decimals={1} min={30} max={250} onChange={v => v && up({ weightKg: v })} />
        <NumField small label="Größe" unit="cm" value={p.heightCm} min={120} max={230} onChange={v => v && up({ heightCm: v })} />
      </div>
      <NumField small label="Alter" unit="Jahre" value={p.age} min={14} max={99} onChange={v => v && up({ age: v })} />
      <Field label="Aktivität"><select className="select" value={p.activity} onChange={e => up({ activity: Number(e.target.value) })}>{ACTIVITY.map(a => <option key={a.v} value={a.v}>{a.label}</option>)}</select></Field>
      <div className="grid2">
        <NumField small label="Protein pro kg" unit="g" value={p.proteinPerKg} step={0.1} decimals={1} min={1.2} max={3} onChange={v => v && up({ proteinPerKg: v })} />
        <NumField small label="Fett-Anteil" unit="%" value={p.fatPct} step={5} min={15} max={40} onChange={v => v && up({ fatPct: v })} />
      </div>
      <p className="tiny faint">Formel nach Mifflin-St. Jeor. Das ist ein Startwert: Steigt dein Körpergewicht beim Aufbau nach 2–3 Wochen nicht um etwa 0,25–0,5 % pro Woche, erhöhe um 100–200 kcal.</p>
    </div>
  </Card>;
}
