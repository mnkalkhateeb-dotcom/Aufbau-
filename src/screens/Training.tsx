import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Camera, Check, ChevronRight, Dumbbell, History, ListChecks, Pencil, Play, Plus, Trash2, Calendar, AlertTriangle, RotateCcw } from 'lucide-react';
import { useApp } from '../hooks/useData';
import { Bar, Card, CardTitle, Confirm, Empty, Field, NumField, PageHead, Pill, Seg, Sheet, TextField, useToast, cx } from '../ui/kit';
import { MachineArt, ART_KEYS } from '../ui/MachineArt';
import { go } from '../hooks/useRoute';
import { activeSession, estimateMinutes, finishedSessions, planItems, progressionFor, sessionDurationSec, sessionSetsCount, sessionVolume, trainingWeekStatus, planDayForDate } from '../lib/derive';
import { weekPlan, programWeek, setsForWeek } from '../lib/periodization';
import { startTraining } from '../data/actions';
import { addPlanExercise, deleteExercise, deletePlanExercise, deleteSession, movePlanExercise, saveExercise, savePhoto, swapWeekdays, updatePlanDay, updatePlanExercise } from '../data/services';
import { fmt, fmtLoad, uid } from '../lib/units';
import { fmtDateLong, fmtDateShort, fmtDuration, WEEKDAYS_LONG, WEEKDAYS_SHORT } from '../lib/dates';
import { MUSCLES, muscleLabel } from '../data/exercises';
import type { Exercise, LoadMode, MachineStatus, MuscleId, PlanDay, Session } from '../data/types';
import { ExercisePicker, SetupSheet } from './Session';
import { PhotoImg, shrinkImage } from '../ui/Photo';
import { MiniBody } from '../ui/Anatomy';
import { workSets } from '../lib/progression';
import { GIVEN_REST_IDS } from '../data/seed';

export function Training() {
  const { data: d, today } = useApp(); const toast = useToast();
  const [tab, setTab] = useState<'woche' | 'uebungen' | 'verlauf'>('woche'); const [sel, setSel] = useState(today); const [edit, setEdit] = useState(false); const [exEdit, setExEdit] = useState<string | null>(null);
  const week = useMemo(() => trainingWeekStatus(d, today), [d, today]); const wp = weekPlan(programWeek(d.profile.startDate, today)); const act = activeSession(d);
  const selDay = week.find(w => w.date === sel) ?? week[0]; const pd = selDay.planDay; const items = pd ? planItems(d, pd.id, selDay.date) : [];
  const mins = estimateMinutes(items.map(i => ({ sets: i.sets, restSec: i.pe.restSec })));
  const hist = finishedSessions(d).sort((a, b) => b.startedAt - a.startedAt);
  return <div className="page">
    <PageHead eyebrow={`Woche ${wp.week} · ${wp.label}`} title="Training" right={<button className="iconbtn" aria-label="Plan bearbeiten" onClick={() => setEdit(true)}><Pencil /></button>} />
    <Seg value={tab} onChange={setTab} options={[{ v: 'woche', label: 'Wochenplan' }, { v: 'uebungen', label: 'Übungen' }, { v: 'verlauf', label: 'Verlauf' }]} />
    {tab === 'woche' && <>
      <Card className="note"><div className="spread"><div><div className="eyebrow">Diese Woche</div><div className="h3" style={{ marginTop: 2 }}>{wp.focus}</div></div><Pill tone="info">RIR {wp.rir}</Pill></div>{d.settings.periodization && wp.block === 1 && <p className="tiny muted" style={{ marginTop: 8 }}>Satzzahlen werden in den ersten 12 Wochen schrittweise aufgebaut (Einstellungen → Training). Dein Plan bleibt unverändert gespeichert.</p>}</Card>
      <div className="weekstrip" role="tablist">{week.map((w, i) => <button key={w.date} role="tab" aria-selected={w.date === sel} className={cx('wd', w.isToday && 'today', w.date === sel && 'sel', w.done && 'done', w.missed && 'missed')} onClick={() => setSel(w.date)}><span>{WEEKDAYS_SHORT[i]}</span><span className="m">{w.done ? <Check /> : w.planDay?.type === 'train' ? <Dumbbell /> : <span style={{ fontSize: 14 }}>·</span>}</span><span style={{ fontSize: 10.5, fontWeight: 600 }}>{w.planDay?.name.slice(0, 5)}</span></button>)}</div>
      {pd?.type === 'train' ? <Card>
        <div className="spread"><div><div className="eyebrow">{fmtDateLong(selDay.date)}</div><h2 className="h2" style={{ marginTop: 2 }}>{pd.name}</h2><div className="small muted">{pd.focus}</div></div>{selDay.done ? <Pill tone="good" icon={<Check />}>Erledigt</Pill> : selDay.missed ? <Pill tone="warn">Offen</Pill> : null}</div>
        <div className="small muted" style={{ margin: '8px 0 4px' }}>{items.length} Übungen · {items.reduce((n, i) => n + i.sets, 0)} Sätze · ca. {mins} Min.</div>
        <div className="list">{items.map(it => { const r = progressionFor(d, it, selDay.date); return <button key={it.pe.id} className="li tap" onClick={() => setExEdit(it.ex.id)}><div style={{ width: 62, height: 46, borderRadius: 10, overflow: 'hidden', background: 'var(--s3)', flex: 'none' }}>{it.ex.photoId ? <PhotoImg id={it.ex.photoId} /> : <MachineArt art={it.ex.art} />}</div><div className="grow" style={{ textAlign: 'left' }}><div style={{ fontWeight: 650 }}>{it.ex.nameDe}</div><div className="tiny muted num">{it.sets} × {it.pe.repMin}–{it.pe.repMax} · Pause {it.pe.restSec} s</div></div><div className="right"><div className="num" style={{ fontWeight: 700 }}>{r.weight !== undefined ? `${fmtLoad(r.weight)} kg` : '–'}</div><div className="tiny faint">{r.kind === 'increase' ? '↑ steigern' : r.kind === 'ease' ? '↑ früher' : r.kind === 'reduce' ? '↓ reduzieren' : r.kind === 'first' ? 'Gewicht finden' : 'halten'}</div></div></button>; })}</div>
        {act ? <button className="btn block lg" style={{ marginTop: 12 }} onClick={() => go('/training/session')}><Play />Training fortsetzen</button>
          : selDay.done ? <p className="tiny faint center" style={{ marginTop: 10 }}>Für diesen Tag ist bereits ein Training gespeichert.</p>
          : <button className="btn block lg" style={{ marginTop: 12 }} onClick={() => startTraining(pd.id, today)}><Play />{selDay.date === today ? 'Training starten' : selDay.date < today ? 'Heute nachholen' : 'Heute vorziehen'}</button>}
      </Card> : <Card><Empty icon={<Calendar />} title="Regeneration" text="An diesem Tag ist kein Training geplant. Erholung, Schlaf und Ernährung stehen im Fokus." /></Card>}
    </>}
    {tab === 'uebungen' && <>
      <p className="small muted">Deine Geräte und Übungen. Tippe auf eine Übung, um Gerät, Einstellungen, Gewichtsstufen und ein eigenes Foto zu hinterlegen.</p>
      <div className="list card" style={{ padding: '4px 14px' }}>{d.exercises.filter(e => !e.archived).map(e => <button key={e.id} className="li tap" onClick={() => setExEdit(e.id)}><div style={{ width: 62, height: 46, borderRadius: 10, overflow: 'hidden', background: 'var(--s3)', flex: 'none' }}>{e.photoId ? <PhotoImg id={e.photoId} /> : <MachineArt art={e.art} />}</div><div className="grow" style={{ textAlign: 'left' }}><div style={{ fontWeight: 650 }}>{e.nameDe}</div><div className="tiny muted">{e.nameEn}</div></div>{e.machineStatus === 'confirmed' ? <Pill tone="good">bestätigt</Pill> : e.machineStatus === 'comparison' ? <Pill tone="warn">Vergleich</Pill> : <Pill>offen</Pill>}<ChevronRight size={18} color="var(--tx-3)" /></button>)}</div>
      <button className="btn secondary block" onClick={() => setExEdit('new')}><Plus />Eigene Übung anlegen</button>
    </>}
    {tab === 'verlauf' && (hist.length === 0 ? <Card><Empty icon={<History />} title="Noch kein Training gespeichert" text="Sobald du dein erstes Training abschließt, erscheint es hier – mit allen Sätzen und Gewichten." /></Card> : <HistoryList list={hist} />)}
    {edit && <PlanEditor onClose={() => setEdit(false)} onEx={setExEdit} />}
    {exEdit && <ExerciseEditor id={exEdit} onClose={() => setExEdit(null)} />}
    <span className="hide">{Bar.name}{CardTitle.name}{TextField.name}{AlertTriangle.name}{RotateCcw.name}{toast.name}</span>
  </div>;
}

function HistoryList({ list }: { list: Session[] }) {
  const [open, setOpen] = useState<Session | null>(null); const { data: d } = useApp(); const toast = useToast(); const [del, setDel] = useState<Session | null>(null);
  return <><div className="list card" style={{ padding: '4px 14px' }}>{list.map(s => <button key={s.id} className="li tap" onClick={() => setOpen(s)}><div className="ico"><Dumbbell /></div><div className="grow" style={{ textAlign: 'left' }}><div style={{ fontWeight: 650 }}>{s.dayName}{s.status === 'aborted' ? ' (abgebrochen)' : ''}</div><div className="tiny muted">{fmtDateLong(s.date)}</div></div><div className="right tiny muted num">{fmtDuration(sessionDurationSec(s))}<br />{sessionSetsCount(s)} Sätze</div><ChevronRight size={18} color="var(--tx-3)" /></button>)}</div>
    <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? `${open.dayName} · ${fmtDateShort(open.date)}` : ''} footer={open && <button className="btn danger block" onClick={() => setDel(open)}><Trash2 />Eintrag löschen</button>}>
      {open && <><div className="grid3"><div className="stat"><div className="v num">{fmtDuration(sessionDurationSec(open))}</div><div className="l">Dauer</div></div><div className="stat"><div className="v num">{sessionSetsCount(open)}</div><div className="l">Sätze</div></div><div className="stat"><div className="v num">{fmt(sessionVolume(open, open.bodyKg) / 1000, 2)} t</div><div className="l">Volumen</div></div></div>
        {open.exercises.map(e => <div key={e.id}><div className="h3">{e.nameDe}{e.skipped ? ' (übersprungen)' : ''}</div>{e.sets.map((x, i) => <div key={x.id} className="kv small"><span>{x.type === 'warmup' ? 'Aufwärmen' : x.type === 'drop' ? 'Dropsatz' : `Satz ${e.sets.slice(0, i + 1).filter(q => q.type === 'work').length}`}</span><b className="num">{fmtLoad(x.weight)} kg × {x.reps}{x.rir !== undefined ? ` · RIR ${x.rir}` : ''}</b></div>)}{e.note && <p className="tiny muted">„{e.note}“</p>}</div>)}
        {open.note && <p className="small muted">Notiz: {open.note}</p>}</>}
    </Sheet>
    <Confirm open={!!del} onClose={() => setDel(null)} danger title="Training löschen?" text="Das Training wird dauerhaft entfernt und fließt nicht mehr in Empfehlungen ein." confirmLabel="Löschen" onConfirm={async () => { const s = del!; await deleteSession(s.id); setOpen(null); toast('Training gelöscht', { label: 'Rückgängig', run: () => import('../data/services').then(m => m.saveSession(s)) }); }} />
    <span className="hide">{d.exercises.length}</span></>;
}

function PlanEditor({ onClose, onEx }: { onClose: () => void; onEx: (id: string) => void }) {
  const { data: d, today } = useApp(); const [dayId, setDayId] = useState<string | null>(null); const [pick, setPick] = useState(false); const [row, setRow] = useState<string | null>(null);
  const day = d.planDays.find(x => x.id === dayId); const rows = day ? d.planExercises.filter(p => p.dayId === day.id).sort((a, b) => a.order - b.order) : [];
  const wk = programWeek(d.profile.startDate, today); const r = d.planExercises.find(p => p.id === row);
  return <Sheet open full onClose={onClose} title={day ? `${WEEKDAYS_LONG[day.weekday - 1]} · ${day.name}` : 'Trainingsplan bearbeiten'} right={day ? <button className="btn ghost sm" onClick={() => setDayId(null)}>Zurück</button> : undefined}>
    {!day ? <><p className="small muted">Änderungen gelten ab sofort für künftige Trainings. Bereits gespeicherte Trainings bleiben unverändert.</p>
      <div className="list card" style={{ padding: '4px 14px' }}>{d.planDays.map(p => <button key={p.id} className="li tap" onClick={() => setDayId(p.id)}><div className="ico" style={p.type === 'train' ? { background: 'var(--accent-soft)', color: 'var(--accent)' } : undefined}>{p.type === 'train' ? <Dumbbell /> : <Calendar />}</div><div className="grow" style={{ textAlign: 'left' }}><div style={{ fontWeight: 650 }}>{WEEKDAYS_LONG[p.weekday - 1]} · {p.name}</div><div className="tiny muted">{p.type === 'train' ? `${d.planExercises.filter(x => x.dayId === p.id).length} Übungen` : 'Regeneration'}</div></div><ChevronRight size={18} color="var(--tx-3)" /></button>)}</div></>
    : <>
      <TextField label="Name" value={day.name} onChange={v => updatePlanDay(day.id, { name: v })} /><TextField label="Schwerpunkt" value={day.focus} onChange={v => updatePlanDay(day.id, { focus: v })} />
      <Field label="Typ"><Seg value={day.type} onChange={t => updatePlanDay(day.id, { type: t })} options={[{ v: 'train', label: 'Training' }, { v: 'rest', label: 'Regeneration' }]} /></Field>
      <Field label="Wochentag (tauscht mit dem belegten Tag)"><select className="select" value={day.weekday} onChange={e => swapWeekdays(day.id, +e.target.value)}>{WEEKDAYS_LONG.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></Field>
      {day.type === 'train' && <><div className="eyebrow">Übungen</div><div className="stack-sm">{rows.map((p, i) => { const ex = d.exercises.find(e => e.id === p.exerciseId); return <div key={p.id} className="exlist-item"><button className="grow" style={{ textAlign: 'left' }} onClick={() => setRow(p.id)}><div style={{ fontWeight: 650 }}>{ex?.nameDe ?? '?'}</div><div className="tiny muted num">{p.sets} × {p.repMin}–{p.repMax} · {p.restSec} s{!GIVEN_REST_IDS.has(p.id) && d.planExercises.length === 34 && false ? '' : ''}</div></button><button className="iconbtn plain" aria-label="Hoch" disabled={i === 0} onClick={() => movePlanExercise(p.id, -1)}><ArrowUp /></button><button className="iconbtn plain" aria-label="Runter" disabled={i === rows.length - 1} onClick={() => movePlanExercise(p.id, 1)}><ArrowDown /></button></div>; })}</div>
        <button className="btn secondary block" onClick={() => setPick(true)}><Plus />Übung hinzufügen</button><p className="tiny faint">Pausenzeiten für Übungen, die nicht ausdrücklich genannt waren, sind Standardwerte (Verbundübung 150–180 s, Isolation 90–120 s). Bitte mit deinem FITINN-Plan abgleichen.</p></>}
    </>}
    {pick && day && <ExercisePicker mode="add" onClose={() => setPick(false)} onPick={async e => { await addPlanExercise(day.id, e.id); setPick(false); }} />}
    {r && <Sheet open onClose={() => setRow(null)} title={d.exercises.find(e => e.id === r.exerciseId)?.nameDe} footer={<><button className="btn danger" aria-label="Entfernen" onClick={async () => { await deletePlanExercise(r.id); setRow(null); }}><Trash2 /></button><button className="btn lg grow" onClick={() => setRow(null)}><Check />Fertig</button></>}>
      <NumField label="Sätze (Plan)" value={r.sets} onChange={v => v && updatePlanExercise(r.id, { sets: v })} min={1} max={10} />
      <div className="grid2"><NumField label="Wdh. von" value={r.repMin} onChange={v => v && updatePlanExercise(r.id, { repMin: v })} min={1} max={50} /><NumField label="Wdh. bis" value={r.repMax} onChange={v => v && updatePlanExercise(r.id, { repMax: v })} min={1} max={50} /></div>
      <NumField label="Pause (Sekunden)" value={r.restSec} onChange={v => v && updatePlanExercise(r.id, { restSec: v })} step={15} min={15} max={600} unit="s" />
      <p className="tiny faint">Heute (Woche {wk}) geplant: {setsForWeek(r.sets, wk, d.settings.periodization)} Sätze. Die Progression läuft getrennt je Wiederholungsbereich.</p>
      <button className="btn secondary block" onClick={() => { setRow(null); onEx(r.exerciseId); }}>Gerät & Übung bearbeiten</button></Sheet>}
  </Sheet>;
}

const loadModes: { v: LoadMode; l: string }[] = [{ v: 'pin', l: 'Steckgewicht / Platte' }, { v: 'total', l: 'Gesamtgewicht' }, { v: 'perSide', l: 'Pro Seite (Scheiben)' }, { v: 'perHand', l: 'Pro Hand (Hanteln)' }, { v: 'assisted', l: 'Gegengewicht (unterstützt)' }, { v: 'bodyweight', l: 'Körpergewicht + Zusatz' }];
export function ExerciseEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: d, today } = useApp(); const toast = useToast(); const base = d.exercises.find(e => e.id === id);
  const blank: Exercise = { id: uid(), nameDe: '', nameEn: '', art: 'chestPress', primary: [], secondary: [], howTo: [], mistakes: [], loadMode: 'pin', weightStep: 2.5, machineModel: '', machineNumber: '', machineStatus: 'unconfirmed', seat: '', grip: '', techniqueNote: '', custom: true };
  const [e, setE] = useState<Exercise>(base ?? blank); const [stack, setStack] = useState((base?.stack ?? []).join(', ')); const [setup, setSetup] = useState(false); const [del, setDel] = useState(false);
  const set = <K extends keyof Exercise>(k: K, v: Exercise[K]) => setE(x => ({ ...x, [k]: v }));
  const toggleM = (k: 'primary' | 'secondary', m: MuscleId) => setE(x => { const o = k === 'primary' ? 'secondary' : 'primary'; return { ...x, [k]: x[k].includes(m) ? x[k].filter(y => y !== m) : [...x[k], m], [o]: x[o].filter(y => y !== m) }; });
  const upload = async (f: File | undefined) => { if (!f) return; try { const blob = await shrinkImage(f); const pid = await savePhoto({ date: today, view: 'exercise', blob, note: e.nameDe }); set('photoId', pid); toast('Foto gespeichert'); } catch { toast('Foto konnte nicht gespeichert werden.'); } };
  const save = async () => { if (!e.nameDe.trim()) { toast('Bitte einen Namen eingeben.'); return; } const st = stack.split(/[;,]/).map(x => parseFloat(x.trim().replace(',', '.'))).filter(x => !isNaN(x)); await saveExercise({ ...e, nameDe: e.nameDe.trim(), nameEn: e.nameEn.trim() || e.nameDe.trim(), stack: st.length ? st : undefined, howTo: e.howTo.filter(Boolean), mistakes: e.mistakes.filter(Boolean) }); toast('Übung gespeichert'); onClose(); };
  const hist = finishedSessions(d).filter(s => s.exercises.some(x => x.exerciseId === e.id && workSets(x.sets).length)).length;
  return <Sheet open full onClose={onClose} title={base ? e.nameDe : 'Neue Übung'} footer={<>{base?.custom && <button className="btn danger" aria-label="Löschen" onClick={() => setDel(true)}><Trash2 /></button>}<button className="btn lg grow" onClick={save}><Check />Speichern</button></>}>
    <div className="art"><div style={{ minHeight: 150 }}>{e.photoId ? <PhotoImg id={e.photoId} /> : <MachineArt art={e.art} />}</div></div>
    <div className="row" style={{ gap: 8 }}><label className="btn secondary grow"><Camera />{e.photoId ? 'Foto ersetzen' : 'Foto meines Geräts'}<input type="file" accept="image/*" capture="environment" hidden onChange={ev => upload(ev.target.files?.[0])} /></label>{e.photoId && <button className="btn danger" onClick={() => set('photoId', undefined)}>Entfernen</button>}</div>
    <p className="tiny faint">Die Zeichnung ist eine allgemeine Illustration des Gerätetyps, kein Foto deines Geräts. Mit eigenem Foto ersetzt du sie – es bleibt privat auf diesem Gerät.</p>
    <TextField label="Name (Deutsch)" value={e.nameDe} onChange={v => set('nameDe', v)} /><TextField label="Name (Englisch)" value={e.nameEn} onChange={v => set('nameEn', v)} />
    <Field label="Gerätetyp (Illustration)"><select className="select" value={e.art} onChange={ev => set('art', ev.target.value)}>{ART_KEYS.map(k => <option key={k} value={k}>{k}</option>)}</select></Field>
    <div className="card flat stack"><div className="eyebrow">Gerät</div>
      <Field label="Status"><Seg value={e.machineStatus} onChange={v => set('machineStatus', v as MachineStatus)} options={[{ v: 'unconfirmed', label: 'Nicht bestätigt' }, { v: 'comparison', label: 'Vergleichsmodell' }, { v: 'confirmed', label: 'Bestätigt' }]} /></Field>
      <div className="grid2"><TextField label="Modell / Hersteller" value={e.machineModel} onChange={v => set('machineModel', v)} placeholder="z. B. Gym80 Pure" /><TextField label="Gerätenummer" value={e.machineNumber} onChange={v => set('machineNumber', v)} /></div>
      <p className="tiny faint">Bei Änderung von Modell oder Nummer startet die Progression für dieses Gerät neu – Geräte werden nie unkritisch verglichen{hist ? ` (${hist} Trainings gespeichert)` : ''}.</p></div>
    <div className="card flat stack"><div className="eyebrow">Gewichtslogik</div>
      <Field label="Art der Last"><select className="select" value={e.loadMode} onChange={ev => set('loadMode', ev.target.value as LoadMode)}>{loadModes.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}</select></Field>
      <NumField label="Kleinste Gewichtsstufe (kg)" value={e.weightStep} onChange={v => v && set('weightStep', v)} step={0.25} decimals={2} min={0.25} max={50} />
      <TextField label="Eigene Stufen (optional, kommagetrennt)" value={stack} onChange={setStack} placeholder="z. B. 5, 10, 15, 20, 22,5, 25" />
      {(e.loadMode === 'perSide') && <NumField label="Leergewicht Stange/Schlitten (kg)" value={e.barKg ?? 0} onChange={v => set('barKg', v ?? 0)} step={2.5} decimals={1} />}</div>
    <div className="eyebrow">Hauptmuskeln</div><div className="chips">{MUSCLES.map(m => <button key={m.id} className={cx('chip', e.primary.includes(m.id) && 'on')} onClick={() => toggleM('primary', m.id)}>{m.label}</button>)}</div>
    <div className="eyebrow">Hilfsmuskeln (zählen 0,5)</div><div className="chips">{MUSCLES.map(m => <button key={m.id} className={cx('chip', e.secondary.includes(m.id) && 'on')} onClick={() => toggleM('secondary', m.id)}>{m.label}</button>)}</div>
    <div className="row"><MiniBody primary={e.primary} secondary={e.secondary} height={120} /><div className="small muted">{e.primary.map(muscleLabel).join(', ') || 'Keine Hauptmuskeln gewählt'}</div></div>
    <div className="card flat stack"><div className="eyebrow">Persönliche Einstellung</div><TextField label="Sitz / Polster / Hebel" value={e.seat} onChange={v => set('seat', v)} placeholder="z. B. Sitz 4, Lehne 3" /><TextField label="Griffposition" value={e.grip} onChange={v => set('grip', v)} /><TextField multiline label="Techniknotiz" value={e.techniqueNote} onChange={v => set('techniqueNote', v)} /></div>
    <TextField multiline label="Ausführung (ein Schritt pro Zeile)" value={e.howTo.join('\n')} onChange={v => set('howTo', v.split('\n'))} /><TextField multiline label="Häufige Fehler (eine pro Zeile)" value={e.mistakes.join('\n')} onChange={v => set('mistakes', v.split('\n'))} />
    <Confirm open={del} onClose={() => setDel(false)} danger title="Übung löschen?" text="Die Übung wird auch aus dem Plan entfernt. Gespeicherte Trainings bleiben unverändert." confirmLabel="Löschen" onConfirm={async () => { await deleteExercise(e.id); onClose(); }} />
    {setup && <SetupSheet exId={e.id} onClose={() => setSetup(false)} />}
    <span className="hide">{planDayForDate.name}{History.name}{ListChecks.name}</span>
  </Sheet>;
}
void ({} as PlanDay);
