import { useMemo, useState } from 'react';
import { LineChart, Trash2, TrendingUp } from 'lucide-react';
import { useStore } from '../data/store';
import { PlanExercise, exerciseHistory, fmtDate } from '../data/model';
import { removeWorkout } from '../data/actions';
import { bestE1RM, forecast, recommend, workingWeight } from '../lib/overload';
import { Card, Confirm, Empty, PageHead, Sheet } from '../ui/kit';
import { fmtLoad } from '../lib/units';

export function Verlauf() {
  const s = useStore(); const [open, setOpen] = useState<PlanExercise | null>(null);
  const exercises = s.days.flatMap(d => d.exercises);
  const any = s.workouts.length > 0;
  return <div className="page">
    <PageHead eyebrow="Fortschritt" title="Verlauf" />
    {!any && <Card><Empty icon={<LineChart />} title="Noch keine Trainings" text="Sobald du Gewichte einträgst, siehst du hier deinen Verlauf und die Prognose je Übung." /></Card>}
    {any && exercises.map(ex => <ExerciseSummary key={ex.id} ex={ex} onOpen={() => setOpen(ex)} />)}
    {open && <HistorySheet ex={open} onClose={() => setOpen(null)} />}
  </div>;
}

function ExerciseSummary({ ex, onOpen }: { ex: PlanExercise; onOpen: () => void }) {
  const s = useStore(); const hist = useMemo(() => exerciseHistory(s, ex.id), [s, ex.id]);
  if (!hist.length) return null;
  const last = hist[hist.length - 1]; const W = workingWeight(last.sets); const rec = recommend(ex, hist); const fc = forecast(ex, hist);
  const first = workingWeight(hist[0].sets);
  return <Card onClick={onOpen}>
    <div className="spread"><h2 className="h3">{ex.name}</h2><span className="pill">{hist.length} {hist.length === 1 ? "Training" : "Trainings"}</span></div>
    <Spark values={hist.map(h => workingWeight(h.sets) ?? 0)} />
    <div className="kv"><span>Zuletzt ({fmtDate(last.date)})</span><b>{fmtLoad(W)} kg × {last.sets.filter(x => x.weight === W).map(x => x.reps).join(' / ')}</b></div>
    {first != null && W != null && hist.length > 1 && <div className="kv"><span>Seit Beginn</span><b>{W - first >= 0 ? '+' : ''}{fmtLoad(W - first)} kg</b></div>}
    <div className="kv"><span>Nächstes Training</span><b>{rec.weight != null ? `${fmtLoad(rec.weight)} kg × ${rec.reps.join(' / ')}` : '–'}</b></div>
    <div className="kv"><span className="row"><TrendingUp size={16} />Prognose in 4 Wochen</span><b>{fc ? `ca. ${fmtLoad(fc.weight)} kg × ${ex.repMin}` : 'ab 2 Trainings über 1 Woche'}</b></div>
  </Card>;
}

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1, W = 300, H = 48;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * (W - 8) + 4},${H - 6 - ((v - lo) / span) * (H - 12)}`).join(' ');
  return <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden><polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>;
}

function HistorySheet({ ex, onClose }: { ex: PlanExercise; onClose: () => void }) {
  const s = useStore(); const hist = exerciseHistory(s, ex.id).reverse(); const [del, setDel] = useState<string | null>(null);
  return <Sheet open onClose={onClose} title={ex.name}>
    <div className="list">{hist.map(h => <div className="hist-row" key={h.workoutId}>
      <span className="muted">{fmtDate(h.date)}</span>
      <span className="grow right"><b>{h.sets.map(x => `${fmtLoad(x.weight)}×${x.reps}`).join('  ')}</b><br /><span className="tiny faint">geschätztes Maximum ca. {fmtLoad(Math.round(bestE1RM(h.sets)))} kg</span></span>
      <button className="iconbtn plain" onClick={() => setDel(h.workoutId)} aria-label="Training löschen"><Trash2 /></button>
    </div>)}</div>
    <Confirm open={!!del} danger title="Training löschen?" text="Das ganze Training an diesem Tag (alle Übungen) wird gelöscht." confirmLabel="Löschen" onConfirm={() => del && removeWorkout(del)} onClose={() => setDel(null)} />
  </Sheet>;
}
