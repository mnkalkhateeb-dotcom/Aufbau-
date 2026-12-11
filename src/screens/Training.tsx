import { useMemo, useState } from 'react';
import { CalendarDays, ClipboardList, Dumbbell, TrendingUp, Wand2 } from 'lucide-react';
import { useStore } from '../data/store';
import { AppState, PlanDay, PlanExercise, exerciseHistory, fmtDate } from '../data/model';
import { findWorkout, setSet, today } from '../data/actions';
import { forecast, recommend } from '../lib/overload';
import { Card, Empty, NumField, PageHead, cx } from '../ui/kit';
import { go } from '../hooks/useRoute';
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
  const s = useStore(); const [date, setDate] = useState(today()); const [picked, setPicked] = useState<string>();
  const dayId = picked && s.days.some(d => d.id === picked) ? picked : nextDayId(s, date);
  const day = s.days.find(d => d.id === dayId);

  if (!s.days.length) return <div className="page"><PageHead eyebrow="Training" title="Los geht's" />
    <Card><Empty icon={<ClipboardList />} title="Noch kein Plan" text="Lege zuerst deinen Trainingsplan an: Tage, Übungen, Sätze und Wiederholungen." action={<button className="btn" onClick={() => go('/plan')}>Plan erstellen</button>} /></Card></div>;

  return <div className="page">
    <PageHead eyebrow={date === today() ? 'Heute' : fmtDate(date)} title={day?.name ?? 'Training'}
      right={<label className="row small muted"><CalendarDays size={18} /><input className="dateinput" type="date" value={date} max={today()} onChange={e => e.target.value && setDate(e.target.value)} aria-label="Datum" /></label>} />
    <div className="chips" role="tablist" aria-label="Trainingstag">{s.days.map(d => <button key={d.id} role="tab" aria-selected={d.id === dayId} className={cx('chip', d.id === dayId && 'on')} onClick={() => setPicked(d.id)}>{d.name}</button>)}</div>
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
