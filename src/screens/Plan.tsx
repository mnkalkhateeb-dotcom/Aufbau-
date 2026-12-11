import { useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardList, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useStore } from '../data/store';
import { PlanDay, PlanExercise, newExercise } from '../data/model';
import { addDay, moveDay, moveExercise, removeDay, removeExercise, saveExercise, updateDay } from '../data/actions';
import { Card, Confirm, Empty, Field, NumField, PageHead, Sheet, TextField } from '../ui/kit';
import { fmtLoad } from '../lib/units';
import { GROUPS, Group, searchLibrary } from '../data/library';
import { cx } from '../ui/kit';

export function Plan() {
  const s = useStore(); const [newName, setNewName] = useState('');
  const [edit, setEdit] = useState<{ dayId: string; ex: PlanExercise } | null>(null);
  const [delDay, setDelDay] = useState<PlanDay | null>(null);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const add = () => { addDay(newName || `Tag ${String.fromCharCode(65 + s.days.length)}`); setNewName(''); };

  return <div className="page">
    <PageHead eyebrow="Mein Plan" title="Trainingsplan" />
    {!s.days.length && <Card><Empty icon={<ClipboardList />} title="Plan selbst erstellen" text="Lege deine Trainingstage an (z. B. „Push“, „Pull“, „Beine“ oder „Tag A“) und füge jedem Tag Übungen hinzu." /></Card>}

    {s.days.map((d, di) => <Card key={d.id}>
      <div className="row" style={{ marginBottom: 8 }}>
        <input className="input grow" style={{ fontWeight: 650 }} value={d.name} onChange={e => updateDay(d.id, { name: e.target.value })} aria-label="Name des Trainingstags" />
        <button className="iconbtn plain" disabled={di === 0} onClick={() => moveDay(d.id, -1)} aria-label="Tag nach oben"><ChevronUp /></button>
        <button className="iconbtn plain" disabled={di === s.days.length - 1} onClick={() => moveDay(d.id, 1)} aria-label="Tag nach unten"><ChevronDown /></button>
        <button className="iconbtn plain" onClick={() => setDelDay(d)} aria-label="Tag löschen"><Trash2 /></button>
      </div>
      <input className="input" style={{ marginBottom: 8, minHeight: 42, fontSize: 15 }} value={d.focus ?? ''} onChange={e => updateDay(d.id, { focus: e.target.value })} placeholder="Trainingsteil, z. B. Brust & Trizeps" aria-label="Trainingsteil" />
      {d.exercises.map((ex, i) => <div className="exrow" key={ex.id}>
        <button className="grow" style={{ textAlign: 'left' }} onClick={() => setEdit({ dayId: d.id, ex })}>
          <div className="h3">{ex.name || 'Ohne Namen'}</div>
          <div className="small muted">{ex.equip ? `${ex.equip} · ` : ''}{ex.sets} Sätze × {ex.repMin}–{ex.repMax} Wdh. · Steigerung {fmtLoad(ex.step)} kg</div>
        </button>
        <button className="iconbtn plain" disabled={i === 0} onClick={() => moveExercise(d.id, ex.id, -1)} aria-label="Übung nach oben"><ChevronUp /></button>
        <button className="iconbtn plain" disabled={i === d.exercises.length - 1} onClick={() => moveExercise(d.id, ex.id, 1)} aria-label="Übung nach unten"><ChevronDown /></button>
        <button className="iconbtn plain" onClick={() => setEdit({ dayId: d.id, ex })} aria-label="Übung bearbeiten"><Pencil /></button>
      </div>)}
      <button className="btn secondary sm block" style={{ marginTop: 10 }} onClick={() => setPickFor(d.id)}><Plus />Übung hinzufügen</button>
    </Card>)}

    <Card>
      <div className="row"><div className="grow"><TextField value={newName} onChange={setNewName} placeholder={`z. B. Push, Pull, Beine oder Tag ${String.fromCharCode(65 + s.days.length)}`} /></div>
        <button className="btn" onClick={add}><Plus />Tag</button></div>
    </Card>

    {pickFor && <LibrarySheet onClose={() => setPickFor(null)} onPick={ex => { setEdit({ dayId: pickFor, ex }); setPickFor(null); }} />}
    {edit && <ExerciseSheet key={edit.ex.id} dayId={edit.dayId} initial={edit.ex} isNew={!s.days.find(d => d.id === edit.dayId)?.exercises.some(e => e.id === edit.ex.id)} onClose={() => setEdit(null)} />}
    <Confirm open={!!delDay} danger title={`„${delDay?.name}“ löschen?`} text="Der Tag und seine Übungen verschwinden aus dem Plan. Bereits eingetragene Trainings bleiben im Verlauf." confirmLabel="Löschen" onConfirm={() => delDay && removeDay(delDay.id)} onClose={() => setDelDay(null)} />
  </div>;
}

function ExerciseSheet({ dayId, initial, isNew, onClose }: { dayId: string; initial: PlanExercise; isNew: boolean; onClose: () => void }) {
  const [ex, setEx] = useState(initial); const up = (p: Partial<PlanExercise>) => setEx(e => ({ ...e, ...p }));
  const valid = ex.name.trim() && ex.sets >= 1 && ex.repMin >= 1 && ex.repMax >= ex.repMin && ex.step > 0;
  const save = () => { saveExercise(dayId, { ...ex, name: ex.name.trim() }); onClose(); };
  return <Sheet open onClose={onClose} title={isNew ? 'Neue Übung' : 'Übung bearbeiten'}
    footer={<>{!isNew && <button className="btn danger" onClick={() => { removeExercise(dayId, ex.id); onClose(); }} aria-label="Übung löschen"><Trash2 /></button>}<button className="btn grow" disabled={!valid} onClick={save}>Speichern</button></>}>
    <div className="stack">
      <TextField label="Name der Übung" value={ex.name} onChange={v => up({ name: v })} placeholder="z. B. Bankdrücken" />
      <NumField label="Sätze" value={ex.sets} min={1} max={10} onChange={v => up({ sets: v ?? 1 })} />
      <div className="grid2">
        <NumField small label="Wdh. von" value={ex.repMin} min={1} max={50} onChange={v => up({ repMin: v ?? 1 })} />
        <NumField small label="Wdh. bis" value={ex.repMax} min={1} max={50} onChange={v => up({ repMax: v ?? 1 })} />
      </div>
      <NumField label="Gewichtssteigerung" unit="kg" value={ex.step} step={0.5} decimals={2} min={0.25} max={20} onChange={v => up({ step: v ?? 2.5 })} />
      <Field label="So funktioniert der Vorschlag" hint={`Du trainierst im Bereich ${ex.repMin}–${ex.repMax}. Schaffst du in allen Sätzen ${ex.repMax} Wiederholungen, schlägt die App ${fmtLoad(ex.step)} kg mehr vor.`}><span /></Field>
      {ex.repMax < ex.repMin && <p className="small" style={{ color: 'var(--bad)' }}>„Wdh. bis“ muss mindestens so groß sein wie „Wdh. von“.</p>}
    </div>
  </Sheet>;
}

function LibrarySheet({ onClose, onPick }: { onClose: () => void; onPick: (ex: PlanExercise) => void }) {
  const [q, setQ] = useState(''); const [group, setGroup] = useState<Group | null>(null);
  const list = searchLibrary(q, group);
  return <Sheet open full onClose={onClose} title="Übung wählen">
    <div className="stack">
      <button className="btn secondary block" onClick={() => onPick(newExercise(q.trim()))}><Pencil />Eigene Übung{q.trim() ? ` „${q.trim()}“` : ''} anlegen</button>
      <div className="row" style={{ position: 'relative' }}><Search size={18} style={{ position: 'absolute', left: 14, color: 'var(--tx-3)' }} /><input className="input" style={{ paddingLeft: 42 }} value={q} onChange={e => setQ(e.target.value)} placeholder="Suchen, z. B. Bankdrücken, Kabelzug" aria-label="Übung suchen" /></div>
      <div className="chips">{[null, ...GROUPS].map(gr => <button key={gr ?? 'alle'} className={cx('chip', group === gr && 'on')} onClick={() => setGroup(gr)}>{gr ?? 'Alle'}</button>)}</div>
      <div className="list">{list.map(e => <button key={e.name} className="li tap" onClick={() => onPick({ ...newExercise(e.name), repMin: e.repMin, repMax: e.repMax, step: e.step, group: e.group, equip: e.equip })}>
        <div className="grow"><div className="h3">{e.name}</div><div className="small muted">{e.group} · {e.equip}</div></div><Plus size={20} color="var(--accent)" />
      </button>)}
      {!list.length && <p className="muted small center">Nichts gefunden. Lege sie oben als eigene Übung an.</p>}</div>
    </div>
  </Sheet>;
}
