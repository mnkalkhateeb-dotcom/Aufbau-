import { useState } from 'react';
import { Scale, Sparkles, TrendingUp } from 'lucide-react';
import { useStore } from '../data/store';
import { AppState, dateKey, defaultProfile, exerciseHistory, fmtDate } from '../data/model';
import { saveCheckin } from '../data/actions';
import { Advice, isDue, nextDue } from '../lib/checkin';
import { calculate } from '../lib/calories';
import { workingWeight } from '../lib/overload';
import { NumField, Seg, cx } from '../ui/kit';
import { fmt, fmtLoad } from '../lib/units';

/** Was hat sich im Training seit dem letzten Check-in getan? */
export function trainingRecap(s: AppState, since?: string) {
  const out: { name: string; from: number; to: number }[] = [];
  for (const ex of s.days.flatMap(d => d.exercises)) {
    const h = exerciseHistory(s, ex.id); if (h.length < 2) continue;
    const before = since ? [...h].reverse().find(x => x.date <= since) ?? h[0] : h[0];
    const a = workingWeight(before.sets), b = workingWeight(h[h.length - 1].sets);
    if (a != null && b != null && before !== h[h.length - 1]) out.push({ name: ex.name, from: a, to: b });
  }
  return out.filter(x => x.to > x.from).sort((x, y) => (y.to - y.from) / y.from - (x.to - x.from) / x.from);
}

/** Check-in-Karte: fragt nach Gewicht und Gefühl, passt danach das Kalorienziel an. */
export function CheckinCard({ force }: { force?: boolean }) {
  const s = useStore(); const today = dateKey(); const every = s.checkinEvery ?? 14; const w = s.weighIns ?? [];
  const last = w[w.length - 1]; const due = isDue(w, every, today);
  const [kg, setKg] = useState<number | null>(last?.kg ?? s.profile?.weightKg ?? null);
  const [feeling, setFeeling] = useState<'gut' | 'okay' | 'schwer'>('gut');
  const [result, setResult] = useState<{ adv: Advice; kcal: number } | null>(null);
  const [open, setOpen] = useState(false);
  if (!due && !force && !result && !open) return null;

  if (result) return <div className="card hero stack-sm">
    <div className="eyebrow row"><Sparkles size={14} />Check-in gespeichert</div>
    <div className="h2">{result.adv.delta ? `Neues Kalorienziel: ${fmt(result.kcal)} kcal` : `Kalorienziel bleibt: ${fmt(result.kcal)} kcal`}</div>
    <p className="small muted">{result.adv.reason}</p>
    <button className="btn secondary" onClick={() => { setResult(null); setOpen(false); }}>Alles klar</button>
  </div>;

  if (!due && !open) return <div className="card stack-sm">
    <div className="spread"><span className="small muted">Nächster Check-in am <b>{fmtDate(nextDue(w, every)!)}</b></span><button className="linkbtn" onClick={() => setOpen(true)}>Jetzt eintragen</button></div>
  </div>;

  const recap = trainingRecap(s, last?.date);
  const save = () => { if (!kg) return; const adv = saveCheckin({ date: today, kg, feeling }); const st = { ...(s.profile ?? defaultProfile()), weightKg: kg }; setResult({ adv, kcal: calculate(st, (s.kcalAdjust ?? 0) + adv.delta).kcal }); };
  return <div className={cx('card stack', due && 'hero')}>
    <div><div className="eyebrow row"><Scale size={14} />{last ? `Check-in · letzter am ${fmtDate(last.date)}` : 'Erster Check-in'}</div>
      <div className="h2" style={{ marginTop: 4 }}>Wie läuft's? Wie viel wiegst du heute?</div>
      <p className="small muted">Am besten morgens, nüchtern, nach dem WC. Danach passe ich dein Kalorienziel an, wenn nötig.</p></div>
    {recap.length > 0 && <div className="target stack-sm"><span className="small row"><TrendingUp size={15} /><b>Stärker geworden{last ? ' seit dem letzten Check-in' : ''}:</b></span>
      {recap.slice(0, 4).map(r => <span className="small" key={r.name}>{r.name}: {fmtLoad(r.from)} → <b>{fmtLoad(r.to)} kg</b></span>)}</div>}
    <NumField label="Körpergewicht" unit="kg" value={kg} step={0.1} decimals={1} min={30} max={250} onChange={setKg} />
    <div className="field"><label>Wie fühlt sich dein Fortschritt an?</label><Seg value={feeling} onChange={setFeeling} options={[{ v: 'gut', label: 'Gut' }, { v: 'okay', label: 'Okay' }, { v: 'schwer', label: 'Schwer' }]} /></div>
    <button className="btn block" disabled={!kg} onClick={save}>Check-in speichern</button>
  </div>;
}
