import { useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, Check, ChevronRight, ClipboardList, Dumbbell, Play, TrendingUp, Wand2 } from 'lucide-react';
import { useStore } from '../data/store';
import { AppState, PlanDay, PlanExercise, dateKey, exerciseHistory, fmtDate } from '../data/model';
import { findWorkout, setSet, today } from '../data/actions';
import { forecast, recommend } from '../lib/overload';
import { Card, Empty, NumField, PageHead, cx } from '../ui/kit';
import { go, useRoute } from '../hooks/useRoute';
import { CheckinCard } from './Checkin';
import { fmtLoad } from '../lib/units';

/** Welcher Plantag ist als Nächstes dran? Der nach dem zuletzt trainierten. */
function nextDayId(s: AppState, date: string): string | undefined {
  if (!s.days.length) return undefined;
  const todays = s.workouts.filter(w => w.date === date).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (todays && s.days.some(d => d.id === todays.dayId)) return todays.dayId;
  const last = s.workouts.filter(w => w.date < date).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.updatedAt - a.updatedAt))[0];
  const i = last ? s.days.findIndex(d => d.id === last.dayId) : -1;
  return s.days[(i + 1) % s.days.length].id;
}

export function Training() {
  const s = useStore(); const r = useRoute(); const sel = r.path[1];
  if (!s.days.length) return <div className="page"><PageHead eyebrow="Training" title="Los geht's" />
    <Card><Empty icon={<ClipboardList />} title="Noch kein Plan" text="Lege zuerst deinen Trainingsplan an: Tage, Übungen, Sätze und Wiederholungen." action={<button className="btn" onClick={() => go('/plan')}>Plan erstellen</button>} /></Card></div>;
  if (sel && s.days.some(d => d.id === sel)) return <DayLog key={sel} initialDay={sel} />;
  return <Overview />;
}

/** Hauptseite: der ganze Plan auf einen Blick, mit Zielgewicht je Übung. */
function Overview() {
  const s = useStore(); const t = today(); const next = nextDayId(s, t);
  const nextDay = s.days.find(d => d.id === next);
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 6); const wk = dateKey(weekAgo);
  const thisWeek = new Set(s.workouts.filter(w => w.date >= wk && w.exercises.some(e => e.sets.some(x => x.reps))).map(w => w.date + w.dayId)).size;
  const exCount = s.days.reduce((n, d) => n + d.exercises.length, 0);
  const lastDone = (dayId: string) => s.workouts.filter(w => w.dayId === dayId && w.exercises.some(e => e.sets.some(x => x.reps))).map(w => w.date).sort().pop();
  return <div className="page">
    <PageHead eyebrow={new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })} title="Dein Plan" />
    <CheckinCard />
    <div className="grid3">
      <div className="card tight center stat"><div className="v">{s.days.length}</div><div className="l">Trainingstage</div></div>
      <div className="card tight center stat"><div className="v">{exCount}</div><div className="l">Übungen</div></div>
      <div className="card tight center stat"><div className="v">{thisWeek}</div><div className="l">Letzte 7 Tage</div></div>
    </div>
    {nextDay && <div className="card hero">
      <div className="eyebrow">{lastDone(nextDay.id) === t ? 'Heute trainiert' : 'Als Nächstes'}</div>
      <div className="spread" style={{ marginTop: 4 }}><h2 className="h1">{nextDay.name}</h2><span className="pill">{nextDay.exercises.length} Übungen</span></div>
      {nextDay.focus?.trim() && <div className="muted" style={{ marginTop: 2 }}>{nextDay.focus}</div>}
      <button className="btn block lg" style={{ marginTop: 14 }} onClick={() => go('/training/' + nextDay.id)}>{lastDone(nextDay.id) === t ? <><Check />Weiter eintragen</> : <><Play />Training starten</>}</button>
    </div>}
    {s.days.map((d, i) => { const ld = lastDone(d.id); return <Card key={d.id} className={cx('planday', d.id === next && 'next')} onClick={() => go('/training/' + d.id)}>
      <div className="spread" style={{ marginBottom: 6 }}>
        <div className="row"><span className="daynum">{i + 1}</span><div><h3 className="h2">{d.name}</h3>{d.focus?.trim() && <div className="small" style={{ color: 'var(--accent)', fontWeight: 600 }}>{d.focus}</div>}<div className="tiny faint">{ld ? `Zuletzt ${ld === t ? 'heute' : fmtDate(ld)}` : 'Noch nicht trainiert'}</div></div></div>
        <ChevronRight color="var(--tx-3)" />
      </div>
      {d.exercises.length ? <div className="ovlist">{d.exercises.map(ex => { const rec = recommend(ex, exerciseHistory(s, ex.id, { before: t, exclude: findWorkout(s, t, d.id)?.id })); return <div className="ovrow" key={ex.id}>
        <div className="grow"><div className="nm">{ex.name}</div><div className="tiny faint">{ex.sets} × {ex.repMin}–{ex.repMax}{ex.equip ? ` · ${ex.equip}` : ''}</div></div>
        <div className="goal">{rec.weight != null ? <><b>{fmtLoad(rec.weight)} kg</b><span className={cx('tiny', rec.kind === 'increase' ? 'up' : rec.kind === 'reduce' ? 'down' : 'faint')}>{rec.kind === 'increase' ? '▲ steigern' : rec.kind === 'reduce' ? '▼ leichter' : `× ${rec.reps.join('/')}`}</span></> : <span className="tiny faint">Startgewicht finden</span>}</div>
      </div>; })}</div> : <p className="small muted">Noch keine Übungen.</p>}
    </Card>; })}
    <button className="btn outline block" onClick={() => go('/plan')}>Plan bearbeiten</button>
  </div>;
}

function DayLog({ initialDay }: { initialDay: string }) {
  const s = useStore(); const [date, setDate] = useState(today()); const [picked, setPicked] = useState<string>(initialDay);
  const dayId = picked && s.days.some(d => d.id === picked) ? picked : nextDayId(s, date);
  const day = s.days.find(d => d.id === dayId);

  return <div className="page">
    <button className="linkbtn" style={{ alignSelf: 'flex-start' }} onClick={() => go('/training')}><ArrowLeft size={17} />Übersicht</button>
    <PageHead eyebrow={(date === today() ? 'Heute' : fmtDate(date)) + (day?.focus?.trim() ? ` · ${day.focus}` : '')} title={day?.name ?? 'Training'}
      right={<label className="row small muted"><CalendarDays size={18} /><input className="dateinput" type="date" value={date} max={today()} onChange={e => e.target.value && setDate(e.target.value)} aria-label="Datum" /></label>} />
    <div className="chips" role="tablist" aria-label="Trainingstag">{s.days.map(d => <button key={d.id} role="tab" aria-selected={d.id === dayId} className={cx('chip', d.id === dayId && 'on')} onClick={() => { setPicked(d.id); history.replaceState(null, '', '#/training/' + d.id); }}>{d.name}</button>)}</div>
    {day && !day.exercises.length && <Card><Empty icon={<Dumbbell />} title="Keine Übungen" text={`„${day.name}“ hat noch keine Übungen.`} action={<button className="btn" onClick={() => go('/plan')}>Übungen hinzufügen</button>} /></Card>}
    {day?.exercises.map(ex => <ExerciseCard key={ex.id} s={s} day={day} ex={ex} date={date} />)}
    {day && day.exercises.length > 0 && <p className="tiny faint center">Alles wird sofort auf deinem Gerät gespeichert. Ein Satz zählt, sobald Gewicht und Wiederholungen eingetragen sind.</p>}
  </div>;
}

function ExerciseCard({ s, day, ex, date }: { s: AppState; day: PlanDay; ex: PlanExercise; date: string }) {
  const w = findWorkout(s, date, day.id);
  const hist = useMemo(() => exerciseHistory(s, ex.id, { exclude: w?.id, before: date }), [s, ex.id, w?.id, date]);
  const rec = recommend(ex, hist); const fc = forecast(ex, hist);
  const logged = w?.exercises.find(e => e.exerciseId === ex.id)?.sets ?? [];
  const rows = Math.max(ex.sets, logged.length);
  const fill = () => { if (rec.weight == null) return; for (let i = 0; i < ex.sets; i++) if (logged[i]?.weight == null) setSet(date, day.id, ex.id, i, { weight: rec.weight }); };

  return <Card>
    <div className="spread" style={{ marginBottom: 10 }}><h2 className="h3 grow">{ex.name || 'Übung'}</h2><span className="pill">{ex.sets} × {ex.repMin}–{ex.repMax}</span></div>
    <div className={cx('target stack-sm', rec.kind === 'reduce' && 'reduce')} style={{ marginBottom: 12 }}>
      <div className="row"><b className="grow">{rec.kind === 'first' ? rec.headline : `Ziel: ${fmtLoad(rec.weight)} kg × ${rec.reps.join(' / ')}`}</b>
        {rec.weight != null && <button className="linkbtn" onClick={fill}><Wand2 size={16} />Übernehmen</button>}</div>
      <span className="small muted">{rec.reason}</span>
      {fc && <span className="small"><TrendingUp size={15} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />Prognose in {fc.weeks} Wochen: etwa <b>{fmtLoad(fc.weight)} kg × {ex.repMin}</b></span>}
    </div>
    <div className="setgrid" style={{ marginBottom: 6 }}><span className="hd">Satz</span><span className="hd">Gewicht (kg)</span><span className="hd">Wdh.</span></div>
    <div className="stack-sm">{Array.from({ length: rows }, (_, i) => <div className="setgrid" key={i}>
      <span className="n">{i + 1}</span>
      <NumField small value={logged[i]?.weight ?? null} step={ex.step || 2.5} decimals={2} max={1000} placeholder={rec.weight != null ? fmtLoad(rec.weight) : 'kg'} onChange={v => setSet(date, day.id, ex.id, i, { weight: v })} />
      <NumField small value={logged[i]?.reps ?? null} step={1} max={100} placeholder={String(rec.reps[i] ?? ex.repMin)} onChange={v => setSet(date, day.id, ex.id, i, { reps: v })} />
    </div>)}</div>
    <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => setSet(date, day.id, ex.id, rows, {})}>+ Satz</button>
  </Card>;
}
