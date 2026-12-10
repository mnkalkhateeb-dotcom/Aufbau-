import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, ChevronRight, Clock, Flag, ListOrdered, Minus, MoreHorizontal, Pause, Play, Plus, Repeat, SkipForward, Trash2, Trophy, X, Zap, AlertTriangle, Info } from 'lucide-react';
import { useApp } from '../hooks/useData';
import { Bar, Card, Confirm, NumField, Pill, Sheet, useToast, cx, Seg, Field } from '../ui/kit';
import { MachineArt } from '../ui/MachineArt';
import { MiniBody } from '../ui/Anatomy';
import { go } from '../hooks/useRoute';
import { activeSession, buildSessionExercise, lastResultFor, sessionDurationSec, sessionSetsCount, sessionVolume, finishedSessions } from '../lib/derive';
import { finishSession, saveSession, updateSession } from '../data/services';
import type { LoggedSet, Session, SessionExercise, SetType } from '../data/types';
import { fmt, fmtLoad, uid } from '../lib/units';
import { fmtDuration, fmtDateLong } from '../lib/dates';
import { muscleLabel } from '../data/exercises';
import { beep, buzz, keepAwake, unlockAudio } from '../lib/audio';
import { workSets, effectiveLoad } from '../lib/progression';
import { sessionPRs } from '../lib/records';
import { PhotoImg } from '../ui/Photo';
import { showNotification } from '../lib/reminders';

const modeLabel = { total: 'Gesamtgewicht', perSide: 'pro Seite', pin: 'Steckgewicht', perHand: 'pro Hand', assisted: 'Gegengewicht (Unterstützung)', bodyweight: 'Zusatzgewicht' } as const;
const typeLabel: Record<SetType, string> = { work: 'Arbeitssatz', warmup: 'Aufwärmen', drop: 'Dropsatz' };

export function SessionScreen() {
  const { data: d, today, now } = useApp(); const toast = useToast();
  const s = activeSession(d); const [doneId, setDoneId] = useState<string | null>(null);
  const [menu, setMenu] = useState(false), [list, setList] = useState(false), [confirmAbort, setConfirmAbort] = useState(false), [confirmFinish, setConfirmFinish] = useState(false), [editSet, setEditSet] = useState<string | null>(null), [pick, setPick] = useState<null | 'replace' | 'add'>(null), [info, setInfo] = useState(false);
  const firedRest = useRef<number>(0);
  useEffect(() => { if (s && d.settings.keepAwake) { keepAwake(true); const v = () => document.visibilityState === 'visible' && keepAwake(true); document.addEventListener('visibilitychange', v); return () => { document.removeEventListener('visibilitychange', v); keepAwake(false); }; } }, [!!s, d.settings.keepAwake]); // eslint-disable-line
  // Pausen-Ende: Ton/Vibration (Zeitstempel-basiert – korrekt auch nach App-Wechsel)
  useEffect(() => {
    if (!s?.rest || s.pausedAt) return; const left = s.rest.endsAt - Date.now();
    const fire = () => { if (firedRest.current === s.rest!.endsAt) return; firedRest.current = s.rest!.endsAt; if (d.settings.restSound) beep(); if (d.settings.restVibrate) buzz(); if (document.visibilityState === 'hidden') void showNotification('Pause vorbei', 'Weiter geht’s mit dem nächsten Satz.', 'rest'); };
    if (left <= 0) { if (Date.now() - s.rest.endsAt < 4000) fire(); else firedRest.current = s.rest.endsAt; return; }
    const t = setTimeout(fire, left); return () => clearTimeout(t);
  }, [s?.rest?.endsAt, s?.pausedAt]); // eslint-disable-line
  if (doneId) { const fin = d.sessions.find(x => x.id === doneId); return fin ? <Summary s={fin} /> : null; }
  if (!s) { return <div className="sess"><div className="empty" style={{ margin: 'auto' }}><div className="badge"><Flag /></div><h3 className="h3">Kein aktives Training</h3><p>Starte ein Training über „Heute“ oder „Training“.</p><button className="btn" onClick={() => go('/training')}>Zum Training</button></div></div>; }

  const up = (fn: (x: Session) => Session) => updateSession(s.id, fn);
  const idx = Math.min(s.currentIdx, s.exercises.length - 1); const ex = s.exercises[idx];
  const totalPlanned = s.exercises.filter(e => !e.skipped).reduce((n, e) => n + e.plannedSets, 0); const totalDone = s.exercises.reduce((n, e) => n + workSets(e.sets).length, 0);
  const paused = !!s.pausedAt; const elapsed = sessionDurationSec(s, now);
  const setEx = (i: number, fn: (e: SessionExercise) => SessionExercise) => up(x => ({ ...x, exercises: x.exercises.map((e, k) => (k === i ? fn({ ...e }) : e)) }));
  const goto = (i: number) => up(x => ({ ...x, currentIdx: Math.max(0, Math.min(x.exercises.length - 1, i)) }));
  const togglePause = () => { unlockAudio(); if (paused) { const dt = Date.now() - s.pausedAt!; up(x => ({ ...x, pausedMs: x.pausedMs + dt, pausedAt: undefined, rest: x.rest ? { ...x.rest, endsAt: x.rest.endsAt + dt } : undefined })); } else up(x => ({ ...x, pausedAt: Date.now() })); };
  const finish = async () => { const fin = await finishSession(s.id, 'completed'); setConfirmFinish(false); if (fin) setDoneId(fin.id); };
  const abort = async () => { await finishSession(s.id, 'aborted'); toast('Training beendet – erledigte Sätze wurden gespeichert.'); go('/training'); };
  const nextIdx = s.exercises.findIndex((e, i) => i > idx && !e.skipped && workSets(e.sets).length < e.plannedSets);
  const moveEx = (i: number, dir: -1 | 1) => up(x => { const a = [...x.exercises]; const j = i + dir; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, exercises: a.map((e, k) => ({ ...e, order: k })), currentIdx: x.currentIdx === i ? j : x.currentIdx === j ? i : x.currentIdx }; });

  return <div className="sess" role="dialog" aria-label="Training">
    <div className="sess-top">
      <div className="spread"><button className="iconbtn" onClick={() => setMenu(true)} aria-label="Menü"><MoreHorizontal /></button>
        <div className="center grow"><div className="eyebrow">{s.dayName} · Woche {s.programWeek}</div><div className="h3">Übung {idx + 1} von {s.exercises.length}</div></div>
        <button className={cx('iconbtn', paused && 'accent')} onClick={togglePause} aria-label={paused ? 'Fortsetzen' : 'Pausieren'}>{paused ? <Play /> : <Pause />}</button></div>
      <div className="spread"><span className="row small muted" style={{ gap: 6 }}><Clock size={15} /><b className="num" style={{ color: 'var(--tx)' }}>{fmtDuration(elapsed)}</b>{paused && <Pill tone="warn">pausiert</Pill>}</span><span className="small muted num">{totalDone} / {totalPlanned} Sätze</span></div>
      <Bar value={totalDone} max={Math.max(1, totalPlanned)} />
    </div>
    <div className="sess-body" key={ex.id}>
      <ExerciseView s={s} ex={ex} i={idx} setEx={setEx} onEdit={setEditSet} onList={() => setList(true)} onReplace={() => setPick('replace')} onSkip={() => { setEx(idx, e => ({ ...e, skipped: !e.skipped })); if (!ex.skipped && nextIdx >= 0) goto(nextIdx); }} onInfo={() => setInfo(true)} />
    </div>
    <Dock s={s} ex={ex} idx={idx} setEx={setEx} up={up} nextIdx={nextIdx} goto={goto} onFinish={() => setConfirmFinish(true)} now={now} />
    {paused && <div className="backdrop" style={{ zIndex: 45, display: 'grid', placeItems: 'center' }}><div className="card center stack" style={{ maxWidth: 320 }}><Pause size={36} style={{ margin: '0 auto', color: 'var(--accent)' }} /><h2 className="h2">Training pausiert</h2><p className="muted small">Die Zeit läuft nicht weiter. Dein Fortschritt ist gespeichert.</p><button className="btn lg" onClick={togglePause}><Play />Fortsetzen</button></div></div>}
    <Sheet open={menu} onClose={() => setMenu(false)} title="Training">
      <button className="btn secondary block" onClick={() => { setMenu(false); setList(true); }}><ListOrdered />Übungen & Reihenfolge</button>
      <button className="btn secondary block" onClick={() => { setMenu(false); setPick('add'); }}><Plus />Übung hinzufügen</button>
      <button className="btn secondary block" onClick={() => { setMenu(false); togglePause(); }}><Pause />Pausieren</button>
      <button className="btn block" onClick={() => { setMenu(false); setConfirmFinish(true); }}><Check />Training abschließen</button>
      <button className="btn danger block" onClick={() => { setMenu(false); setConfirmAbort(true); }}><X />Training abbrechen</button>
      <button className="btn ghost block" onClick={() => { setMenu(false); go('/heute'); }}>Später fortsetzen (App verlassen)</button>
    </Sheet>
    <Sheet open={list} onClose={() => setList(false)} title="Übungen">
      <div className="stack-sm">{s.exercises.map((e, i) => <div key={e.id} className="exlist-item" style={{ opacity: e.skipped ? .5 : 1, borderColor: i === idx ? 'var(--accent-line)' : undefined }}>
        <button className="row grow" style={{ textAlign: 'left', gap: 10 }} onClick={() => { goto(i); setList(false); }}><div className="th"><MachineArt art={e.art} /></div><div className="grow"><div style={{ fontWeight: 650 }}>{e.nameDe}</div><div className="tiny muted num">{workSets(e.sets).length}/{e.plannedSets} Sätze{e.skipped ? ' · übersprungen' : ''}</div></div></button>
        <button className="iconbtn plain" aria-label="Nach oben" disabled={i === 0} onClick={() => moveEx(i, -1)}><ArrowUp /></button><button className="iconbtn plain" aria-label="Nach unten" disabled={i === s.exercises.length - 1} onClick={() => moveEx(i, 1)}><ArrowDown /></button></div>)}</div>
    </Sheet>
    <Confirm open={confirmAbort} onClose={() => setConfirmAbort(false)} danger title="Training abbrechen?" text="Bereits abgeschlossene Sätze bleiben gespeichert und fließen in deine Auswertung ein. Nicht abgeschlossene Sätze werden verworfen." confirmLabel="Abbrechen & speichern" onConfirm={abort} />
    <Confirm open={confirmFinish} onClose={() => setConfirmFinish(false)} title="Training abschließen?" text={`${totalDone} von ${totalPlanned} geplanten Sätzen erledigt.${totalDone < totalPlanned ? ' Offene Sätze werden nicht gewertet.' : ''}`} confirmLabel="Abschließen" onConfirm={finish} />
    {pick && <ExercisePicker mode={pick} onClose={() => setPick(null)} onPick={e => { const base = pick === 'replace' ? { sets: ex.plannedSets, repMin: ex.repMin, repMax: ex.repMax, restSec: ex.restSec } : { sets: 2, repMin: 8, repMax: 12, restSec: 120 }; const n = buildSessionExercise(d, e, base, today, idx, uid(), ex.targetRir, pick === 'replace' ? ex.exerciseId : undefined);
      up(x => pick === 'replace' ? { ...x, exercises: x.exercises.map((q, k) => (k === idx ? { ...n, order: k, sets: [] } : q)) } : { ...x, exercises: [...x.exercises, { ...n, order: x.exercises.length }], currentIdx: x.exercises.length }); setPick(null); toast(pick === 'replace' ? 'Übung ersetzt' : 'Übung hinzugefügt'); }} />}
    {editSet && <SetEditor s={s} exIdx={idx} setId={editSet} onClose={() => setEditSet(null)} setEx={setEx} />}
    <Sheet open={info} onClose={() => setInfo(false)} title={ex.nameDe}>
      <ExInfo exId={ex.exerciseId} />
    </Sheet>
  </div>;
}

function ExInfo({ exId }: { exId: string }) {
  const { data } = useApp(); const e = data.exercises.find(x => x.id === exId); if (!e) return null;
  return <><div><div className="eyebrow">Ausführung</div><ol className="muted" style={{ paddingLeft: 20, margin: '8px 0 0', display: 'grid', gap: 6 }}>{e.howTo.map((t, i) => <li key={i}>{t}</li>)}</ol></div>
    <div><div className="eyebrow">Häufige Fehler</div><ul className="muted" style={{ paddingLeft: 20, margin: '8px 0 0', display: 'grid', gap: 6 }}>{e.mistakes.map((t, i) => <li key={i}>{t}</li>)}</ul></div></>;
}

function ExerciseView({ s, ex, i, setEx, onEdit, onList, onReplace, onSkip, onInfo }: { s: Session; ex: SessionExercise; i: number; setEx: (i: number, fn: (e: SessionExercise) => SessionExercise) => void; onEdit: (id: string) => void; onList: () => void; onReplace: () => void; onSkip: () => void; onInfo: () => void }) {
  const { data: d, today } = useApp(); const def = d.exercises.find(e => e.id === ex.exerciseId);
  const last = lastResultFor(d, ex); const [why, setWhy] = useState(false); const [setup, setSetup] = useState(false);
  const w = workSets(ex.sets).length;
  return <>
    <div className="art"><div style={{ minHeight: 120 }}>{def?.photoId ? <PhotoImg id={def.photoId} /> : <MachineArt art={ex.art} label={ex.nameEn} />}</div>
      <div className="corner"><Pill tone={def?.machineStatus === 'confirmed' ? 'good' : undefined}>{def?.photoId ? 'Dein Foto' : 'Illustration'}</Pill>{def?.machineStatus === 'confirmed' ? <Pill tone="good">Gerät bestätigt</Pill> : def?.machineStatus === 'comparison' ? <Pill tone="warn">Vergleichsmodell</Pill> : <Pill>Gerät nicht bestätigt</Pill>}</div></div>
    <div className="spread" style={{ alignItems: 'flex-start' }}>
      <div className="grow"><h2 className="big" style={{ fontSize: 28 }}>{ex.nameDe}</h2><div className="muted small" style={{ fontWeight: 500 }}>{ex.nameEn}{def?.machineModel ? ` · ${def.machineModel}` : ''}{def?.machineNumber ? ` #${def.machineNumber}` : ''}</div>
        <div className="chips" style={{ marginTop: 8, gap: 6 }}>{ex.primary.map(m => <Pill key={m} tone="good">{muscleLabel(m)}</Pill>)}{ex.secondary.map(m => <Pill key={m}>{muscleLabel(m)}</Pill>)}</div></div>
      <MiniBody primary={ex.primary} secondary={ex.secondary} height={108} /></div>
    <div className="row wrap" style={{ gap: 8 }}>
      <button className="chip" onClick={onInfo}><Info />Ausführung</button><button className="chip" onClick={() => setSetup(true)}><Zap />Einstellung{def?.seat ? ': ' + def.seat.slice(0, 18) : ''}</button><button className="chip" onClick={onList}><ListOrdered />Übungen</button><button className="chip" onClick={onReplace}><Repeat />Ersetzen</button><button className="chip" onClick={onSkip}><SkipForward />{ex.skipped ? 'Nicht überspringen' : 'Überspringen'}</button></div>
    {ex.skipped && <div className="card note small">Diese Übung ist übersprungen und wird nicht gewertet.</div>}
    <div className={cx('rec', ex.rec?.kind)}>
      <div className="spread"><div className="h3">{ex.rec?.headline}</div><button className="linkbtn" onClick={() => setWhy(!why)}>{why ? 'Weniger' : 'Warum?'}</button></div>
      {ex.rec?.reps && ex.rec.weight !== undefined && <div className="num" style={{ fontSize: 22, fontWeight: 700 }}>Heute: {fmtLoad(ex.rec.weight)} kg × {ex.rec.reps}</div>}
      {why && <p className="small muted">{ex.rec?.reason}</p>}
    </div>
    <div className="grid2">
      <div className="card tight flat"><div className="eyebrow">Letztes Training</div><div className="num" style={{ fontWeight: 650, marginTop: 4 }}>{last ? `${fmtLoad(last.sets[0].weight)} kg × ${last.sets.map(x => x.reps).join(' / ')}` : 'Noch keine Daten'}</div>{last && <div className="tiny faint">{fmtDateLong(last.date)}</div>}</div>
      <div className="card tight flat"><div className="eyebrow">Ziel heute</div><div className="num" style={{ fontWeight: 650, marginTop: 4 }}>{ex.plannedSets} × {ex.repMin}–{ex.repMax}</div><div className="tiny faint">RIR {ex.targetRir} · Pause {fmt(ex.restSec)} s · {modeLabel[ex.loadMode]}</div></div>
    </div>
    <div className="stack-sm">
      {ex.sets.map((st, k) => { const wi = ex.sets.slice(0, k + 1).filter(q => q.type === 'work').length; return <button key={st.id} className="setcard done tap" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} onClick={() => onEdit(st.id)}><span className={cx('setbadge done', st.type === 'warmup' && 'w')}>{st.type === 'warmup' ? 'W' : st.type === 'drop' ? 'D' : wi}</span><div className="grow left" style={{ textAlign: 'left' }}><div className="num" style={{ fontWeight: 700, fontSize: 18 }}>{fmtLoad(st.weight)} kg × {st.reps}</div><div className="tiny muted">{typeLabel[st.type]}{st.rir !== undefined ? ` · RIR ${st.rir}` : ''}</div></div><ChevronRight size={18} color="var(--tx-3)" /></button>; })}
      {w >= ex.plannedSets && !ex.skipped && <div className="card note small"><Check size={16} style={{ display: 'inline', verticalAlign: -3 }} /> Alle {ex.plannedSets} geplanten Sätze erledigt – super. Du kannst einen Zusatzsatz machen oder zur nächsten Übung gehen.</div>}
    </div>
    {!ex.skipped && <ActiveSet s={s} ex={ex} i={i} setEx={setEx} />}
    <div className="stack-sm"><div className="eyebrow">Notizen & Flags</div>
      <textarea className="textarea" style={{ minHeight: 70, fontSize: 15 }} placeholder="Notiz zu dieser Übung …" value={ex.note ?? ''} onChange={e => setEx(i, x => ({ ...x, note: e.target.value }))} />
      <div className="row wrap" style={{ gap: 8 }}><button className={cx('chip', !ex.techniqueOk && 'on')} onClick={() => setEx(i, x => ({ ...x, techniqueOk: !x.techniqueOk }))}><AlertTriangle />Technik war schwach</button><button className={cx('chip', ex.pain && 'on')} onClick={() => setEx(i, x => ({ ...x, pain: !x.pain }))}><AlertTriangle />Schmerz / Beschwerden</button></div>
      <p className="tiny faint">Bei schwacher Technik oder Schmerzen empfehle ich beim nächsten Mal keine Steigerung.</p></div>
    {setup && def && <SetupSheet exId={def.id} onClose={() => setSetup(false)} />}
  </>;
}

function ActiveSet({ s, ex, i, setEx }: { s: Session; ex: SessionExercise; i: number; setEx: (i: number, fn: (e: SessionExercise) => SessionExercise) => void }) {
  const { data: d } = useApp(); const doneWork = workSets(ex.sets).length; const lastDone = [...ex.sets].reverse().find(x => x.type !== 'warmup');
  const targets = (ex.rec?.reps ?? '').split('/').map(x => parseInt(x)).filter(n => !isNaN(n));
  const baseW = lastDone?.weight ?? ex.rec?.weight ?? 0;
  const mk = (type: SetType) => ({ type, weight: type === 'warmup' ? Math.round((ex.rec?.weight ?? baseW) * 0.5 / ex.weightStep) * ex.weightStep : baseW, reps: type === 'warmup' ? 10 : targets[Math.min(doneWork, targets.length - 1)] ?? ex.repMin, rir: type === 'warmup' ? undefined : parseInt(ex.targetRir) as number | undefined });
  const [draft, setDraft] = useState(() => mk('work')); const [hint, setHint] = useState(false);
  useEffect(() => { setDraft(mk('work')); }, [ex.sets.length, ex.id]); // eslint-disable-line
  const ref = useRef<HTMLDivElement>(null); useEffect(() => { ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, [ex.sets.length]);
  const unit = ex.loadMode === 'perSide' ? 'kg je Seite' : ex.loadMode === 'perHand' ? 'kg je Hand' : ex.loadMode === 'assisted' ? 'kg Unterstützung' : 'kg';
  const wi = doneWork + 1;
  return <div ref={ref} className="setcard active">
    <div className="spread"><div className="row"><span className={cx('setbadge', draft.type === 'warmup' && 'w')}>{draft.type === 'warmup' ? 'W' : draft.type === 'drop' ? 'D' : wi}</span><div><div className="h3">{draft.type === 'work' ? `Satz ${wi}${wi <= ex.plannedSets ? ` von ${ex.plannedSets}` : ' (Zusatz)'}` : typeLabel[draft.type]}</div><div className="tiny muted">Ziel: {ex.repMin}–{ex.repMax} Wdh · RIR {ex.targetRir}</div></div></div>
      <Seg value={draft.type} onChange={t => setDraft(mk(t))} options={[{ v: 'warmup', label: 'W' }, { v: 'work', label: 'Arbeit' }, { v: 'drop', label: 'Drop' }]} /></div>
    <div className="grid2"><NumField label={`Gewicht (${unit})`} value={draft.weight} onChange={v => setDraft(x => ({ ...x, weight: v ?? 0 }))} step={ex.weightStep} decimals={ex.weightStep % 1 === 0 || (ex.weightStep * 2) % 1 === 0 ? 1 : 2} min={0} max={1000} />
      <NumField label="Wiederholungen" value={draft.reps} onChange={v => setDraft(x => ({ ...x, reps: v ?? 0 }))} step={1} min={0} max={200} /></div>
    {ex.loadMode === 'perSide' && ex.barKg ? <div className="tiny faint">≙ Gesamt {fmtLoad(effectiveLoad('perSide', draft.weight, 0, ex.barKg))} kg (inkl. {fmtLoad(ex.barKg)} kg Stange/Schlitten)</div> : null}
    <div className="field"><label>RIR – Wiederholungen in Reserve <button className="linkbtn" style={{ minHeight: 0, marginLeft: 6 }} onClick={() => setHint(!hint)}>?</button></label>
      <div className="rir">{[0, 1, 2, 3, 4].map(n => <button key={n} className={cx(draft.rir === n && 'on')} onClick={() => setDraft(x => ({ ...x, rir: x.rir === n ? undefined : n }))}>{n === 4 ? '4+' : n}</button>)}</div>
      {hint && <p className="tiny muted">0 = Muskelversagen, 1 = noch eine Wiederholung möglich, 2 = noch zwei … Ehrlich schätzen – das steuert deine nächste Steigerung.</p>}</div>
    <CompleteBridge draft={draft} ex={ex} i={i} setEx={setEx} s={s} />
  </div>;
}
/** Der Abschluss-Button sitzt im Dock (Daumenreichweite); die Brücke übergibt den Entwurf über ein Window-Event. */
function CompleteBridge({ draft, ex, i, setEx }: { draft: { type: SetType; weight: number; reps: number; rir?: number }; ex: SessionExercise; i: number; setEx: (i: number, fn: (e: SessionExercise) => SessionExercise) => void; s: Session }) {
  const ref = useRef({ draft, ex, i }); ref.current = { draft, ex, i };
  const toast = useToast(); useEffect(() => { const h = () => { const { draft: dr, i: ii, ex: cx_ } = ref.current; if (dr.type !== 'warmup' && dr.weight <= 0 && cx_.loadMode !== 'bodyweight' && cx_.loadMode !== 'assisted') { toast('Bitte zuerst das Gewicht eintragen.'); return; } if (!(dr.reps > 0)) { toast('Bitte die Wiederholungen eintragen.'); return; } const set: LoggedSet = { id: uid(), type: dr.type, weight: dr.weight, reps: dr.reps, rir: dr.rir, done: true, ts: Date.now() }; setEx(ii, e => ({ ...e, sets: [...e.sets, set] })); window.dispatchEvent(new CustomEvent('aufbau:setdone', { detail: { type: dr.type } })); }; window.addEventListener('aufbau:complete', h); return () => window.removeEventListener('aufbau:complete', h); }, [setEx, toast]);
  return null;
}

function Dock({ s, ex, idx, setEx, up, nextIdx, goto, onFinish, now }: { s: Session; ex: SessionExercise; idx: number; setEx: (i: number, fn: (e: SessionExercise) => SessionExercise) => void; up: (fn: (x: Session) => Session) => void; nextIdx: number; goto: (i: number) => void; onFinish: () => void; now: number }) {
  const left = s.rest ? Math.max(0, Math.ceil((s.rest.endsAt - (s.pausedAt ?? now)) / 1000)) : 0; const resting = !!s.rest && !s.pausedAt;
  useEffect(() => { const h = (e: Event) => { const type = (e as CustomEvent).detail.type as SetType; const rest = type === 'warmup' ? 60 : type === 'drop' ? 30 : ex.restSec; up(x => ({ ...x, rest: { endsAt: Date.now() + rest * 1000, total: rest } })); buzz(12); }; window.addEventListener('aufbau:setdone', h); return () => window.removeEventListener('aufbau:setdone', h); }, [ex.restSec, up]);
  const [, tick] = useState(0); useEffect(() => { if (!s.rest) return; const t = setInterval(() => tick(x => x + 1), 250); return () => clearInterval(t); }, [s.rest?.endsAt]); // eslint-disable-line
  const w = workSets(ex.sets).length; const allDone = w >= ex.plannedSets || ex.skipped; const isLast = nextIdx < 0;
  const over = s.rest ? Date.now() >= s.rest.endsAt : false;
  return <div className="sess-dock">
    {s.rest && !s.pausedAt && <div className="restbar" role="timer" aria-live="off">
      <div style={{ position: 'relative', width: 52, height: 52 }}><svg width="52" height="52" style={{ transform: 'rotate(-90deg)' }}><circle cx="26" cy="26" r="22" fill="none" stroke="var(--s4)" strokeWidth="5" /><circle cx="26" cy="26" r="22" fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" strokeDasharray={138.2} strokeDashoffset={138.2 * (1 - Math.min(1, left / Math.max(1, s.rest.total)))} /></svg></div>
      <div className="grow"><div className="eyebrow">{over ? 'Pause vorbei' : 'Pause'}</div><div className="t" style={{ color: over ? 'var(--accent)' : undefined }}>{over ? 'Los!' : fmtDuration(left)}</div></div>
      <button className="iconbtn" aria-label="15 Sekunden weniger" onClick={() => up(x => ({ ...x, rest: x.rest && { ...x.rest, endsAt: x.rest.endsAt - 15000 } }))}><Minus /></button>
      <button className="iconbtn" aria-label="15 Sekunden mehr" onClick={() => up(x => ({ ...x, rest: x.rest && { ...x.rest, endsAt: x.rest.endsAt + 15000, total: x.rest.total + 15 } }))}><Plus /></button>
      <button className="btn sm secondary" onClick={() => up(x => ({ ...x, rest: undefined }))}>Skip</button></div>}
    <div className="row" style={{ gap: 10 }}>
      <button className="iconbtn" style={{ width: 56, height: 56 }} aria-label="Vorherige Übung" disabled={idx === 0} onClick={() => goto(idx - 1)}><ArrowLeft /></button>
      {!ex.skipped && !allDone ? <button className="btn lg grow" style={{ minHeight: 60 }} onClick={() => { unlockAudio(); window.dispatchEvent(new Event('aufbau:complete')); }}><Check />Satz abschließen</button>
        : !isLast ? <button className="btn lg grow" style={{ minHeight: 60 }} onClick={() => goto(nextIdx)}>Nächste Übung<ArrowRight /></button>
        : <button className="btn lg grow" style={{ minHeight: 60 }} onClick={onFinish}><Trophy />Training abschließen</button>}
      {!ex.skipped && !allDone ? <button className="iconbtn" style={{ width: 56, height: 56 }} aria-label="Nächste Übung" disabled={idx >= s.exercises.length - 1} onClick={() => goto(idx + 1)}><ArrowRight /></button> : <button className="iconbtn" style={{ width: 56, height: 56 }} aria-label="Zusatzsatz" onClick={() => { unlockAudio(); window.dispatchEvent(new Event('aufbau:complete')); }} title="Zusatzsatz"><Plus /></button>}
    </div>
  </div>;
}

function SetEditor({ s, exIdx, setId, onClose, setEx }: { s: Session; exIdx: number; setId: string; onClose: () => void; setEx: (i: number, fn: (e: SessionExercise) => SessionExercise) => void }) {
  const ex = s.exercises[exIdx]; const st = ex.sets.find(x => x.id === setId); const [v, setV] = useState(st); if (!st || !v) return null;
  return <Sheet open onClose={onClose} title="Satz bearbeiten" footer={<><button className="btn danger" aria-label="Satz löschen" onClick={() => { setEx(exIdx, e => ({ ...e, sets: e.sets.filter(q => q.id !== setId) })); onClose(); }}><Trash2 /></button><button className="btn lg grow" onClick={() => { setEx(exIdx, e => ({ ...e, sets: e.sets.map(q => (q.id === setId ? v : q)) })); onClose(); }}><Check />Speichern</button></>}>
    <Seg value={v.type} onChange={t => setV({ ...v, type: t })} options={[{ v: 'warmup', label: 'Aufwärmen' }, { v: 'work', label: 'Arbeit' }, { v: 'drop', label: 'Dropsatz' }]} />
    <div className="grid2"><NumField label="Gewicht (kg)" value={v.weight} onChange={x => setV({ ...v, weight: x ?? 0 })} step={ex.weightStep} decimals={2} /><NumField label="Wiederholungen" value={v.reps} onChange={x => setV({ ...v, reps: x ?? 0 })} /></div>
    <Field label="RIR"><div className="rir">{[0, 1, 2, 3, 4].map(n => <button key={n} className={cx(v.rir === n && 'on')} onClick={() => setV({ ...v, rir: v.rir === n ? undefined : n })}>{n === 4 ? '4+' : n}</button>)}</div></Field>
  </Sheet>;
}

export function SetupSheet({ exId, onClose }: { exId: string; onClose: () => void }) {
  const { data } = useApp(); const e = data.exercises.find(x => x.id === exId)!; const [seat, setSeat] = useState(e.seat), [grip, setGrip] = useState(e.grip), [tn, setTn] = useState(e.techniqueNote);
  return <Sheet open onClose={onClose} title="Individuelle Einstellung" footer={<button className="btn lg block" onClick={async () => { const { db } = await import('../data/db'); await db.exercises.update(exId, { seat, grip, techniqueNote: tn }); onClose(); }}><Check />Speichern</button>}>
    <p className="small muted">Sitzhöhe, Rückenlehne, Griffposition – wird für diese Übung gespeichert und beim nächsten Mal angezeigt.</p>
    <div className="field"><label>Sitz / Polster / Hebel</label><input className="input" value={seat} onChange={ev => setSeat(ev.target.value)} placeholder="z. B. Sitz 4, Lehne 3" /></div>
    <div className="field"><label>Griffposition</label><input className="input" value={grip} onChange={ev => setGrip(ev.target.value)} placeholder="z. B. Obergriff, schulterbreit" /></div>
    <div className="field"><label>Techniknotiz</label><textarea className="textarea" value={tn} onChange={ev => setTn(ev.target.value)} placeholder="Worauf du achten willst …" /></div>
  </Sheet>;
}

export function ExercisePicker({ onClose, onPick, mode }: { onClose: () => void; onPick: (e: import('../data/types').Exercise) => void; mode: string }) {
  const { data } = useApp(); const [q, setQ] = useState('');
  const l = data.exercises.filter(e => !e.archived && (e.nameDe + e.nameEn).toLowerCase().includes(q.toLowerCase()));
  return <Sheet open onClose={onClose} title={mode === 'replace' ? 'Übung ersetzen' : 'Übung hinzufügen'} full>
    <input className="input" placeholder="Übung suchen …" value={q} onChange={e => setQ(e.target.value)} />
    <div className="list">{l.map(e => <button key={e.id} className="li tap" onClick={() => onPick(e)}><div className="th" style={{ width: 56, height: 42, borderRadius: 10, overflow: 'hidden', background: 'var(--s3)' }}><MachineArt art={e.art} /></div><div className="grow" style={{ textAlign: 'left' }}><div style={{ fontWeight: 600 }}>{e.nameDe}</div><div className="tiny muted">{e.primary.map(muscleLabel).join(', ')}</div></div><ChevronRight size={18} color="var(--tx-3)" /></button>)}</div>
  </Sheet>;
}

function Summary({ s }: { s: Session }) {
  const { data: d } = useApp(); const prs = sessionPRs(d, s.id); const vol = sessionVolume(s, s.bodyKg); const sets = sessionSetsCount(s);
  const prev = finishedSessions(d).filter(x => x.id !== s.id && x.planDayId === s.planDayId && x.startedAt < s.startedAt).sort((a, b) => b.startedAt - a.startedAt)[0];
  const pv = prev ? sessionVolume(prev, prev.bodyKg) : null;
  return <div className="sess"><div className="sess-body" style={{ paddingTop: 'calc(var(--st) + 18px)' }}>
    <div className="center stack-sm" style={{ paddingTop: 10 }}><div className="badge" style={{ width: 72, height: 72, borderRadius: 24, background: 'var(--accent-soft)', border: '1px solid var(--accent-line)', display: 'grid', placeItems: 'center', margin: '0 auto', color: 'var(--accent)' }}><Trophy size={34} /></div><h1 className="h1">{s.status === 'completed' ? 'Training geschafft' : 'Training beendet'}</h1><div className="muted">{s.dayName} · {fmtDateLong(s.date)}</div></div>
    <div className="grid2"><div className="card tight"><div className="stat"><div className="v num">{fmtDuration(s.endedAt ? Math.round((s.endedAt - s.startedAt - s.pausedMs) / 1000) : 0)}</div><div className="l">Dauer</div></div></div><div className="card tight"><div className="stat"><div className="v num">{sets}</div><div className="l">Arbeitssätze</div></div></div>
      <div className="card tight"><div className="stat"><div className="v num">{fmt(vol / 1000, 2)} t</div><div className="l">Volumen{pv ? ` · ${vol >= pv ? '+' : '−'}${fmt(Math.abs(vol - pv) / 1000, 2)} t ggü. letztem ${s.dayName}` : ''}</div></div></div><div className="card tight"><div className="stat"><div className="v num">{prs.length}</div><div className="l">Neue Rekorde</div></div></div></div>
    {prs.length > 0 && <Card className="note"><div className="eyebrow" style={{ marginBottom: 8 }}>Persönliche Rekorde</div>{prs.map(p => <div key={p.exerciseId} className="kv"><span>{p.nameDe}</span><b className="num">{p.kind === 'weight' ? `${fmtLoad(p.weight)} kg` : `${fmtLoad(p.weight)} × ${p.reps}`}</b></div>)}<p className="tiny faint" style={{ marginTop: 6 }}>Geschätztes 1RM nach Epley – eine Schätzung.</p></Card>}
    <Card><div className="eyebrow" style={{ marginBottom: 6 }}>Ergebnisse</div>{s.exercises.map(e => { const w = workSets(e.sets); return <div key={e.id} className="kv" style={{ opacity: e.skipped ? .5 : 1 }}><span>{e.nameDe}</span><b className="num">{e.skipped ? 'übersprungen' : w.length ? `${fmtLoad(w[0].weight)} × ${w.map(x => x.reps).join('/')}` : '–'}</b></div>; })}</Card>
    <textarea className="textarea" placeholder="Notiz zum Training (optional)" defaultValue={s.note ?? ''} onBlur={e => updateSession(s.id, x => ({ ...x, note: e.target.value }))} />
    <p className="tiny faint center">Die nächsten Empfehlungen siehst du vor jeder Übung.</p>
    <div className="row" style={{ gap: 10, paddingBottom: 'calc(16px + var(--sb))' }}><button className="btn secondary grow lg" onClick={() => go('/training')}>Zum Training</button><button className="btn grow lg" onClick={() => go('/heute')}>Fertig</button></div>
  </div></div>;
}
