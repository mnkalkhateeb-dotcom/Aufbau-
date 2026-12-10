import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Dumbbell, Ruler, Scale as ScaleIcon, Trash2, TrendingUp, Utensils, Image as ImageIcon, Trophy, Target } from 'lucide-react';
import { liveQuery } from 'dexie';
import { useApp } from '../hooks/useData';
import { Bar, Card, CardTitle, Confirm, Empty, Field, NumField, PageHead, Pill, Seg, Sheet, TextField, useToast, cx } from '../ui/kit';
import { BarChart, LineChart, dayX } from '../ui/charts';
import { BodyPair } from '../ui/Anatomy';
import { PhotoImg, shrinkImage, usePhotoUrl } from '../ui/Photo';
import { db } from '../data/db';
import { savePhoto } from '../data/services';
import { dayTotals, finishedSessions, muscleNextPlanned, nutriMap, sessionDurationSec, sessionSetsCount, sessionVolume, targetOn, waistSeries, wpoints } from '../lib/derive';
import { currentWeight, forecastGoal, monthlyChange, movingAverageSeries, periodTrend, weekCompare, weeklyTargetRange } from '../lib/trend';
import { WEEKLY_TARGET, muscleStats, recoveryLabel, type MuscleStat } from '../lib/muscles';
import { findPRs } from '../lib/records';
import { effectiveLoad, est1RM, workSets } from '../lib/progression';
import { goalList } from '../lib/goals';
import { addDays, fmtDateLong, fmtDateShort, fmtMonthYear, range as dayRange, weekStartOf } from '../lib/dates';
import { fmt, fmtLoad, fmtSigned, mean, uid } from '../lib/units';
import { MUSCLES, muscleLabel } from '../data/exercises';
import type { Measurement, MuscleId, ProgressPhoto } from '../data/types';

const short = (f: { k: keyof Measurement; l: string }) => (f.k === 'armL' ? 'Arm links' : f.k === 'armR' ? 'Arm rechts' : f.l.split(' ')[0]);
const dm = (k: string) => `${+k.slice(8, 10)}.${+k.slice(5, 7)}.`;
const RANGES = [{ v: 7, label: '7 T' }, { v: 14, label: '14 T' }, { v: 30, label: '30 T' }, { v: 90, label: '90 T' }, { v: 0, label: 'Alles' }];
const Note = ({ children }: { children: React.ReactNode }) => <p className="tiny muted" style={{ margin: '8px 2px 0' }}>{children}</p>;

export function Fortschritt() {
  const [tab, setTab] = useState<'gewicht' | 'ernaehrung' | 'training' | 'muskeln' | 'koerper'>('gewicht');
  return <div className="page">
    <PageHead eyebrow="Daten & Trends" title="Fortschritt" />
    <Seg scroll value={tab} onChange={setTab} options={[{ v: 'gewicht', label: 'Gewicht' }, { v: 'ernaehrung', label: 'Ernährung' }, { v: 'training', label: 'Training' }, { v: 'muskeln', label: 'Muskeln' }, { v: 'koerper', label: 'Körper' }]} />
    {tab === 'gewicht' && <WeightTab />}{tab === 'ernaehrung' && <NutritionTab />}{tab === 'training' && <TrainingTab />}{tab === 'muskeln' && <MusclesTab />}{tab === 'koerper' && <BodyTab />}
  </div>;
}

function useRange(def = 30) { const [days, setDays] = useState(def); return { days, setDays, ctl: <Seg value={days} onChange={setDays} options={RANGES} /> }; }

function WeightTab() {
  const { data: d, today } = useApp(); const { days, ctl } = useRange(30); const pts = useMemo(() => wpoints(d), [d.weights]);
  const from = days ? addDays(today, -days + 1) : pts[0]?.date ?? today; const vis = pts.filter(p => p.date >= from && p.date <= today);
  const ma = useMemo(() => { const m = movingAverageSeries(pts, 7, 3); return pts.map((p, i) => ({ p, m: m[i] })).filter(x => x.m && x.p.date >= from && x.p.date <= today).map(x => ({ x: dayX(x.p.date), y: x.m!.kg })); }, [pts, from, today]);
  const cur = currentWeight(pts, today); const cmp = weekCompare(pts, today, 3); const t14 = periodTrend(pts, today, 14); const t30 = periodTrend(pts, today, 30);
  const rng = cmp ? weeklyTargetRange(cmp.curAvg, d.profile.gainPctMin, d.profile.gainPctMax) : null; const goals = goalList(d.profile);
  const months = monthlyChange(pts); const waist = waistSeries(d);
  if (!pts.length) return <Card><Empty icon={<ScaleIcon />} title="Noch keine Gewichtsdaten" text="Trage dein Gewicht ein – nach wenigen Tagen erscheint hier dein Trend. Ein einzelner Wert sagt wenig, der 7-Tage-Schnitt viel." /></Card>;
  const kgs = [...vis.map(p => p.kg), ...ma.map(m => m.y)]; const yMin = Math.min(...kgs, ...(vis.length ? [] : [cur?.kg ?? 65])), yMax = Math.max(...kgs);
  return <>
    {ctl}
    <Card>
      <CardTitle icon={<TrendingUp />}>Gewichtsverlauf</CardTitle>
      {vis.length < 2 ? <Empty icon={<ScaleIcon />} title="Zu wenige Werte im Zeitraum" text="Wähle einen längeren Zeitraum oder trage weitere Gewichte ein." /> : <LineChart ariaLabel="Gewichtsverlauf mit 7-Tage-Schnitt" unit=" kg" height={230}
        series={[{ id: 'raw', label: 'Tageswert', color: 'var(--tx-3)', kind: 'dots', points: vis.map(p => ({ x: dayX(p.date), y: p.kg })) }, { id: 'ma', label: '7-Tage-Schnitt', color: 'var(--accent)', kind: 'line', width: 3, points: ma }]}
        refLines={goals.filter(g => g <= yMax + 1.5 && g >= yMin - 1.5).map(g => ({ y: g, label: `Ziel ${fmt(g, 0)} kg`, color: 'var(--info)' }))} />}
      <Note>Tippe oder fahre über den Verlauf, um Werte pro Tag zu sehen. Die dicke Linie ist der 7-Tage-Schnitt – er glättet Wasser- und Salzschwankungen. Gewichtszunahme ist nicht automatisch Muskelzuwachs.</Note>
    </Card>
    <div className="grid2">
      <Card className="tight"><div className="stat"><div className="v num">{cur ? fmt(cur.kg, 1) : '–'}<span className="small muted"> kg</span></div><div className="l">{cur?.basis === 'avg7' ? '7-Tage-Schnitt' : 'Letzter Wert'}</div></div></Card>
      <Card className="tight"><div className="stat"><div className="v num">{cmp ? fmtSigned(cmp.deltaKg * 1000, 0) : '–'}<span className="small muted"> g</span></div><div className="l">zur Vorwoche{cmp ? ` (${fmtSigned(cmp.deltaPct, 2)} %)` : ''}</div></div></Card>
      <Card className="tight"><div className="stat"><div className="v num">{t14 ? fmtSigned(t14.perWeekPct, 2) : '–'}<span className="small muted"> %/Wo</span></div><div className="l">Ø der letzten 14 Tage</div></div></Card>
      <Card className="tight"><div className="stat"><div className="v num">{t30 ? fmtSigned(t30.perWeekPct, 2) : '–'}<span className="small muted"> %/Wo</span></div><div className="l">Ø der letzten 30 Tage</div></div></Card>
    </div>
    <Card><CardTitle icon={<Target />}>Einordnung</CardTitle>
      <p className="small" style={{ margin: 0 }}>{cmp && rng ? (cmp.deltaKg < rng.min ? `Aktuell ${fmtSigned(cmp.deltaKg * 1000, 0)} g pro Woche – unter dem Zielbereich von ${fmt(rng.min * 1000, 0)}–${fmt(rng.max * 1000, 0)} g.` : cmp.deltaKg > rng.max ? `Aktuell ${fmtSigned(cmp.deltaKg * 1000, 0)} g pro Woche – über dem Zielbereich von ${fmt(rng.min * 1000, 0)}–${fmt(rng.max * 1000, 0)} g. Die Taille im Auge behalten.` : `Aktuell ${fmtSigned(cmp.deltaKg * 1000, 0)} g pro Woche – im Zielbereich (${fmt(rng.min * 1000, 0)}–${fmt(rng.max * 1000, 0)} g).`) : 'Für den Wochenvergleich werden in beiden Wochen mindestens 3 Gewichte benötigt.'}</p>
      <div className="eyebrow" style={{ margin: '14px 0 6px' }}>Prognose bis zum Zielgewicht (unverbindlich)</div>
      {goals.map(g => { const f = forecastGoal(pts, today, g, { minPct: d.profile.gainPctMin, maxPct: d.profile.gainPctMax }); return <div key={g} className="kv small"><span>{fmt(g, 0)} kg</span><b className="num">{f.kind === 'reached' ? 'Erreicht' : f.kind === 'ok' ? `ca. ${fmtDateShort(f.date!)} (${fmtDateShort(f.earliest!)} – ${fmtDateShort(f.latest!)})` : 'noch nicht belastbar'}</b></div>; })}
      <Note>Die Prognose setzt dein bisheriges Tempo fort und ist keine Garantie. {goals.length ? '' : 'Lege Zielgewichte in den Einstellungen fest.'}</Note></Card>
    {months.length > 0 && <Card><CardTitle>Monatsübersicht</CardTitle><div className="list">{months.slice().reverse().slice(0, 12).map(m => <div key={m.month} className="li"><div className="grow"><div style={{ fontWeight: 600 }}>{fmtMonthYear(m.month + '-01')}</div><div className="tiny muted">{m.n} Wiegungen</div></div><div className="right"><div className="num" style={{ fontWeight: 650 }}>{fmt(m.avg, 1)} kg</div><div className="tiny muted num">{m.delta !== null ? fmtSigned(m.delta, 1) + ' kg' : '–'}</div></div></div>)}</div></Card>}
    {waist.length >= 2 && <Card><CardTitle icon={<Ruler />}>Taillenumfang</CardTitle><LineChart unit=" cm" height={170} ariaLabel="Taillenumfang" series={[{ id: 'w', label: 'Taille', color: 'var(--c-carb)', points: waist.map(w => ({ x: dayX(w.date), y: w.cm })) }]} /><Note>Steigt das Gewicht schneller als geplant, zeigt die Taille, ob dabei überproportional Fett dazukommt.</Note></Card>}
  </>;
}

function NutritionTab() {
  const { data: d, today } = useApp(); const { days, ctl } = useRange(14); const nm = nutriMap(d); const n = days || 60;
  const ds = dayRange(addDays(today, -n + 1), today); const doc = ds.filter(x => { const v = nm.get(x); return v && v.kcal > 0; });
  const bar = (key: 'kcal' | 'protein' | 'carbs' | 'fat', color: string) => ds.map(x => { const v = nm.get(x); const t = targetOn(d, x); const val = v && v.kcal > 0 ? dayTotals(d, x)[key] : null; return { label: dm(x), sub: fmtDateLong(x), value: val, color, tip: val !== null ? <div className="tiny">Ziel {fmt(t[key])} {key === 'kcal' ? 'kcal' : 'g'}</div> : <div className="tiny">Nicht dokumentiert</div> }; });
  const avg = (k: 'kcal' | 'protein' | 'carbs' | 'fat') => doc.length ? mean(doc.map(x => dayTotals(d, x)[k])) : null; const t = targetOn(d, today);
  const hit = doc.filter(x => dayTotals(d, x).protein >= targetOn(d, x).protein * 0.95).length;
  if (!doc.length) return <Card><Empty icon={<Utensils />} title="Noch keine Ernährungsdaten" text="Trage Mahlzeiten ein – hier siehst du dann Kalorien und Makros je Tag im Vergleich zum Ziel. Nicht dokumentierte Tage zählen nie als 0." /></Card>;
  return <>{ctl}
    <div className="grid2">{([['kcal', 'Ø Kalorien', 'kcal'], ['protein', 'Ø Protein', 'g'], ['carbs', 'Ø Kohlenhydrate', 'g'], ['fat', 'Ø Fett', 'g']] as const).map(([k, l, u]) => <Card key={k} className="tight"><div className="stat"><div className="v num">{fmt(avg(k))}<span className="small muted"> {u}</span></div><div className="l">{l} · Ziel {fmt(t[k])}</div></div></Card>)}</div>
    <Card><CardTitle icon={<Utensils />}>Kalorien pro Tag</CardTitle><BarChart ariaLabel="Kalorien pro Tag" bars={bar('kcal', 'var(--accent)')} target={t.kcal} unit=" kcal" targetLabel="Ziel" /><Note>Lücken sind nicht dokumentierte Tage – sie werden nicht als 0 gewertet. {doc.length} von {ds.length} Tagen dokumentiert.</Note></Card>
    <Card><CardTitle>Protein pro Tag</CardTitle><BarChart ariaLabel="Protein pro Tag" bars={bar('protein', 'var(--c-protein)')} target={t.protein} unit=" g" targetLabel="Ziel" /><Note>Proteinziel an {hit} von {doc.length} dokumentierten Tagen (≥ 95 %) erreicht.</Note></Card>
    <Card><CardTitle>Kohlenhydrate pro Tag</CardTitle><BarChart ariaLabel="Kohlenhydrate pro Tag" bars={bar('carbs', 'var(--c-carb)')} target={t.carbs} unit=" g" /></Card>
    <Card><CardTitle>Fett pro Tag</CardTitle><BarChart ariaLabel="Fett pro Tag" bars={bar('fat', 'var(--c-fat)')} target={t.fat} unit=" g" /></Card></>;
}

function TrainingTab() {
  const { data: d, today } = useApp(); const { days, ctl } = useRange(90); const toast = useToast(); void toast;
  const all = finishedSessions(d).filter(s => s.status === 'completed').sort((a, b) => a.startedAt - b.startedAt); const from = days ? addDays(today, -days + 1) : '0000-00-00'; const ss = all.filter(s => s.date >= from);
  const prs = useMemo(() => findPRs(d), [d]); const [exId, setExId] = useState<string>('');
  const exs = useMemo(() => { const m = new Map<string, string>(); for (const s of all) for (const e of s.exercises) if (workSets(e.sets).length) m.set(e.exerciseId, e.nameDe); return [...m.entries()]; }, [all.length]);
  const ex = exId || exs[0]?.[0]; const exSeries = useMemo(() => { if (!ex) return []; return all.filter(s => s.date >= from).flatMap(s => { const e = s.exercises.find(x => x.exerciseId === ex); if (!e) return []; const ws = workSets(e.sets); if (!ws.length) return []; const best = Math.max(...ws.map(x => est1RM(effectiveLoad(e.loadMode, x.weight, s.bodyKg, e.barKg ?? 0), x.reps))); const top = Math.max(...ws.map(x => x.weight)); return [{ date: s.date, e1: best, top }]; }); }, [ex, all.length, from]);
  const weeks = useMemo(() => { const w0 = weekStartOf(days && from > d.profile.startDate ? from : all[0]?.date ?? today); const out: { ws: string; n: number; sets: number }[] = []; for (let w = w0; w <= today; w = addDays(w, 7)) { const inW = all.filter(s => s.date >= w && s.date < addDays(w, 7)); out.push({ ws: w, n: inW.length, sets: inW.reduce((t, s) => t + sessionSetsCount(s), 0) }); } return out; }, [all.length, from, today]);
  if (!all.length) return <Card><Empty icon={<Dumbbell />} title="Noch keine Trainingsdaten" text="Schließe dein erstes Training ab – danach siehst du hier Trainingshäufigkeit, Volumen und deine Kraftentwicklung je Übung." /></Card>;
  return <>{ctl}
    <div className="grid3"><Card className="tight"><div className="stat"><div className="v num">{ss.length}</div><div className="l">Trainings</div></div></Card><Card className="tight"><div className="stat"><div className="v num">{ss.length ? fmt(mean(ss.map(s => sessionDurationSec(s) / 60))) : '–'}</div><div className="l">Ø Minuten</div></div></Card><Card className="tight"><div className="stat"><div className="v num">{fmt(ss.reduce((t, s) => t + sessionSetsCount(s), 0))}</div><div className="l">Arbeitssätze</div></div></Card></div>
    <Card><CardTitle icon={<Dumbbell />}>Trainings pro Woche</CardTitle><BarChart ariaLabel="Trainings pro Woche" bars={weeks.map(w => ({ label: dm(w.ws), sub: `Woche ab ${fmtDateShort(w.ws)}`, value: w.n, tip: <div className="tiny">{w.sets} Arbeitssätze</div> }))} target={d.profile.trainingDaysPerWeek} targetLabel="Plan" /><Note>Konstanz schlägt Perfektion – die Linie zeigt deine geplanten Trainingstage.</Note></Card>
    <Card><CardTitle>Volumen je Training</CardTitle><BarChart ariaLabel="Trainingsvolumen" unit=" kg" yFmt={v => fmt(v / 1000, 1) + ' t'} bars={ss.slice(-24).map(s => ({ label: dm(s.date), sub: `${s.dayName} · ${fmtDateShort(s.date)}`, value: Math.round(sessionVolume(s, s.bodyKg)), tip: <div className="tiny">{sessionSetsCount(s)} Sätze · {fmt(sessionDurationSec(s) / 60)} Min.</div> }))} /><Note>Volumen = Gewicht × Wiederholungen aller Arbeitssätze (bei Körpergewichts-Übungen inkl. Körpergewicht).</Note></Card>
    {exs.length > 0 && <Card><CardTitle>Kraftentwicklung</CardTitle><select className="select" value={ex} onChange={e => setExId(e.target.value)}>{exs.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
      {exSeries.length >= 2 ? <><LineChart ariaLabel="Geschätztes 1RM" unit=" kg" height={190} series={[{ id: 'e1', label: 'Geschätztes 1RM', color: 'var(--accent)', kind: 'line', width: 3, points: exSeries.map(x => ({ x: dayX(x.date), y: Math.round(x.e1 * 10) / 10 })) }, { id: 'top', label: 'Höchstes Gewicht', color: 'var(--info)', kind: 'dots', points: exSeries.map(x => ({ x: dayX(x.date), y: x.top })) }]} /><Note>Das geschätzte 1RM (Epley) ist eine Rechengröße, kein gemessener Maximalversuch – zum Vergleich über Zeit geeignet.</Note></> : <p className="small muted" style={{ marginTop: 10 }}>Für den Verlauf werden mindestens zwei Trainings dieser Übung benötigt.</p>}</Card>}
    <Card><CardTitle icon={<Trophy />}>Bestleistungen</CardTitle>{prs.length === 0 ? <p className="small muted">Noch keine – die erste Bestleistung entsteht ab dem zweiten Training einer Übung.</p> : <div className="list">{[...prs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10).map(p => <div key={p.sessionId + p.exerciseId + p.kind} className="li"><div className="grow"><div style={{ fontWeight: 600 }}>{p.nameDe}</div><div className="tiny muted">{fmtDateShort(p.date)} · {fmtLoad(p.weight)} kg × {p.reps}</div></div><Pill tone="gold">{p.kind === 'e1rm' ? '1RM ' + fmt(p.value, 1) : 'Gewicht'}</Pill></div>)}</div>}</Card></>;
}

function MusclesTab() {
  const { data: d, today, now } = useApp(); const [mode, setMode] = useState<'erholung' | 'volumen'>('erholung'); const [sel, setSel] = useState<MuscleId | null>(null);
  const stats = useMemo(() => muscleStats(d.sessions, today, now, d.checkins, muscleNextPlanned(d, today)), [d, today, now]); const [lo, hi] = WEEKLY_TARGET[d.profile.level];
  const paint = (id: MuscleId) => { const s = stats.get(id)!; if (mode === 'erholung') return s.status === 'untrained' ? 'var(--s3)' : s.status === 'ready' ? 'var(--accent)' : s.status === 'recovering' ? 'var(--warn)' : 'var(--bad)'; if (!s.weighted) return 'var(--s3)'; const k = Math.min(1, s.weighted / hi); return `color-mix(in srgb, var(--accent) ${Math.round(25 + k * 75)}%, var(--s3))`; };
  const st = sel ? stats.get(sel) : null; const any = finishedSessions(d).length > 0;
  return <>
    <Seg value={mode} onChange={setMode} options={[{ v: 'erholung', label: 'Erholung' }, { v: 'volumen', label: 'Wochenvolumen' }]} />
    <Card><BodyPair paint={paint} sel={sel} onSelect={id => setSel(id === sel ? null : id)} />
      <div className="legend row wrap" style={{ gap: 12, justifyContent: 'center', marginTop: 8 }}>{mode === 'erholung' ? (['ready', 'recovering', 'fatigued', 'untrained'] as const).map(k => <span key={k} className="tiny muted row" style={{ gap: 6 }}><i className="dot" style={{ background: k === 'ready' ? 'var(--accent)' : k === 'recovering' ? 'var(--warn)' : k === 'fatigued' ? 'var(--bad)' : 'var(--s3)' }} />{recoveryLabel[k]}</span>) : <span className="tiny muted">Je kräftiger, desto näher am Wochenziel ({lo}–{hi} gewichtete Sätze)</span>}</div>
      <Note>{mode === 'erholung' ? 'Erholung ist eine Schätzung aus Zeit seit dem Training, Satzzahl und deinem Muskelkater im Check-in – keine Messung.' : 'Wochenvolumen der letzten 7 Tage: direkte Sätze zählen 1,0, indirekte 0,5 (Schätzung).'}</Note></Card>
    {!any && <Card className="note"><div className="small">Noch keine Trainings gespeichert – die Ansicht füllt sich nach dem ersten Training.</div></Card>}
    {st && <Card><div className="spread"><div><div className="eyebrow">Ausgewählt</div><h3 className="h2">{muscleLabel(st.id)}</h3></div><Pill tone={st.status === 'ready' ? 'good' : st.status === 'untrained' ? undefined : 'warn'}>{recoveryLabel[st.status]}</Pill></div>
      <div className="grid3" style={{ marginTop: 10 }}><div className="stat"><div className="v num">{fmt(st.direct)}</div><div className="l">direkte Sätze</div></div><div className="stat"><div className="v num">{fmt(st.indirect)}</div><div className="l">indirekte Sätze</div></div><div className="stat"><div className="v num">{fmt(st.weighted, 1)}</div><div className="l">gewichtet</div></div></div>
      <Bar value={st.weighted} max={hi} thick /><div className="tiny muted" style={{ marginTop: 6 }}>Wochenziel {lo}–{hi} gewichtete Sätze ({d.profile.level === 'beginner' ? 'Anfänger' : d.profile.level === 'intermediate' ? 'Fortgeschritten' : 'Erfahren'})</div>
      <div className="small muted" style={{ marginTop: 8 }}>{st.lastTrained ? `Zuletzt trainiert: ${fmtDateLong(st.lastTrained)}${st.recovery !== null ? ` · Erholung ca. ${fmt(st.recovery * 100)} %` : ''}.` : 'Noch nicht trainiert.'}{st.nextPlanned ? ` Nächstes Training laut Plan: ${fmtDateLong(st.nextPlanned)}.` : ''}{st.soreness ? ` Muskelkater ${st.soreness}/5 gemeldet.` : ''}</div></Card>}
    <Card><CardTitle>Wochenvolumen je Muskel</CardTitle><div className="list">{MUSCLES.map(m => { const s = stats.get(m.id) as MuscleStat; return <button key={m.id} className="li tap" onClick={() => setSel(m.id)}><div className="grow" style={{ textAlign: 'left' }}><div className="spread"><span style={{ fontWeight: 600 }}>{m.label}</span><span className="num small muted">{fmt(s.weighted, 1)} / {lo}–{hi}</span></div><Bar value={s.weighted} max={hi} /></div></button>; })}</div><Note>Schätzwerte. Ziel für {d.profile.level === 'beginner' ? 'Anfänger' : 'deine Stufe'}: {lo}–{hi} gewichtete Sätze pro Muskel und Woche.</Note></Card>
  </>;
}

function usePhotos() { const [p, setP] = useState<Omit<ProgressPhoto, 'blob'>[]>([]); useEffect(() => { const s = liveQuery(async () => (await db.photos.orderBy('date').toArray()).filter(x => x.view === 'front' || x.view === 'side' || x.view === 'back').map(({ blob, ...r }) => r)).subscribe({ next: setP }); return () => s.unsubscribe(); }, []); return p; }
const MFIELDS: { k: keyof Measurement; l: string; unit: string }[] = [{ k: 'bodyFat', l: 'Körperfett', unit: '%' }, { k: 'waist', l: 'Taille (Bauchnabel)', unit: 'cm' }, { k: 'chest', l: 'Brust', unit: 'cm' }, { k: 'shoulders', l: 'Schultern', unit: 'cm' }, { k: 'armL', l: 'Oberarm links', unit: 'cm' }, { k: 'armR', l: 'Oberarm rechts', unit: 'cm' }, { k: 'forearm', l: 'Unterarm', unit: 'cm' }, { k: 'hip', l: 'Hüfte', unit: 'cm' }, { k: 'thigh', l: 'Oberschenkel', unit: 'cm' }, { k: 'calf', l: 'Wade', unit: 'cm' }];

function BodyTab() {
  const { data: d, today } = useApp(); const toast = useToast(); const photos = usePhotos(); const [mForm, setMForm] = useState(false); const [metric, setMetric] = useState<keyof Measurement>('waist'); const [addPh, setAddPh] = useState(false); const [view, setView] = useState<ProgressPhoto | Omit<ProgressPhoto, 'blob'> | null>(null); const [cmp, setCmp] = useState(false);
  const ms = [...d.measurements].sort((a, b) => a.date.localeCompare(b.date)); const lastWaist = [...ms].reverse().find(m => m.waist); const lastFull = [...ms].reverse().find(m => m.chest || m.armL || m.thigh);
  const waistDue = !lastWaist || addDays(lastWaist.date, 7) <= today; const fullDue = !lastFull || addDays(lastFull.date, 28) <= today; const series = ms.filter(m => typeof m[metric] === 'number').map(m => ({ x: dayX(m.date), y: m[metric] as number }));
  return <>
    <Card><CardTitle icon={<Ruler />} right={<button className="btn sm" onClick={() => setMForm(true)}><Check />Messen</button>}>Körpermaße</CardTitle>
      <div className="row wrap" style={{ gap: 8 }}><Pill tone={waistDue ? 'warn' : 'good'}>{waistDue ? 'Taille: Messung fällig (wöchentlich)' : 'Taille aktuell'}</Pill><Pill tone={fullDue ? 'warn' : 'good'}>{fullDue ? 'Alle Maße: fällig (alle 4 Wochen)' : 'Alle Maße aktuell'}</Pill></div>
      {ms.length === 0 ? <Empty icon={<Ruler />} title="Noch keine Messwerte" text="Miss einmal pro Woche die Taille, alle vier Wochen alle Maße – immer morgens, gleiche Stelle, entspannt." /> : <>
        <div className="chips" style={{ margin: '12px 0 4px' }}>{MFIELDS.filter(f => ms.some(m => typeof m[f.k] === 'number')).map(f => <button key={f.k} className={cx('chip', metric === f.k && 'on')} onClick={() => setMetric(f.k)}>{short(f)}</button>)}</div>
        {series.length >= 2 ? <LineChart height={170} ariaLabel="Körpermaß" unit={MFIELDS.find(f => f.k === metric)?.unit === '%' ? ' %' : ' cm'} series={[{ id: 'm', label: MFIELDS.find(f => f.k === metric)!.l, color: 'var(--accent)', points: series }]} /> : <p className="small muted">Für einen Verlauf werden zwei Messungen benötigt.</p>}
        <div className="list" style={{ marginTop: 8 }}>{[...ms].reverse().slice(0, 6).map(m => <div key={m.id} className="li"><div className="grow"><div style={{ fontWeight: 600 }}>{fmtDateLong(m.date)}</div><div className="tiny muted">{MFIELDS.filter(f => typeof m[f.k] === 'number').map(f => `${short(f)} ${fmt(m[f.k] as number, 1)}`).join(' · ')}</div></div><button className="iconbtn plain" aria-label="Messung löschen" onClick={async () => { await db.measurements.delete(m.id); toast('Messung gelöscht'); }}><Trash2 /></button></div>)}</div></>}
      <Note>Das Körperfett ist nur sinnvoll vergleichbar, wenn du immer dieselbe Methode nutzt. Waage-Werte schwanken stark.</Note></Card>
    <Card><CardTitle icon={<Camera />} right={<div className="row" style={{ gap: 6 }}>{photos.length >= 2 && <button className="btn secondary sm" onClick={() => setCmp(true)}>Vergleich</button>}<button className="btn sm" onClick={() => setAddPh(true)}><Camera />Foto</button></div>}>Fortschrittsfotos</CardTitle>
      {photos.length === 0 ? <Empty icon={<ImageIcon />} title="Noch keine Fotos" text="Fotos bleiben privat auf diesem Gerät. Gleiche Pose, gleiches Licht, gleiche Tageszeit – so werden Veränderungen sichtbar." /> : <div className="photo-grid">{[...photos].reverse().map(p => <button key={p.id} className="photo-tile" onClick={() => setView(p)}><PhotoThumb id={p.id} /><span>{fmtDateShort(p.date)} · {p.view === 'front' ? 'Vorne' : p.view === 'side' ? 'Seite' : 'Hinten'}</span></button>)}</div>}
      <Note>Fotos werden nie hochgeladen oder geteilt. Sie sind nur in deiner lokalen Sicherung enthalten, wenn du sie dort einschließt.</Note></Card>
    {mForm && <MeasureSheet onClose={() => setMForm(false)} />}
    {addPh && <PhotoAdd onClose={() => setAddPh(false)} />}
    {view && <PhotoView p={view as ProgressPhoto} onClose={() => setView(null)} />}
    {cmp && <Compare photos={photos} onClose={() => setCmp(false)} />}
  </>;
}
const PhotoThumb = ({ id }: { id: string }) => <PhotoImg id={id} alt="Fortschrittsfoto" />;

function MeasureSheet({ onClose }: { onClose: () => void }) {
  const { data: d, today } = useApp(); const toast = useToast(); const last = [...d.measurements].sort((a, b) => b.date.localeCompare(a.date))[0]; const [date, setDate] = useState(today); const [v, setV] = useState<Partial<Record<keyof Measurement, number | null>>>({});
  const save = async () => { const o: Partial<Measurement> = {}; for (const f of MFIELDS) { const x = v[f.k]; if (typeof x === 'number' && x > 0) (o as any)[f.k] = x; } if (!Object.keys(o).length) { toast('Bitte mindestens einen Wert eingeben.'); return; } const ex = d.measurements.find(m => m.date === date); await db.measurements.put({ ...(ex ?? {}), ...o, id: ex?.id ?? uid(), date } as Measurement); toast('Messung gespeichert'); onClose(); };
  return <Sheet open full onClose={onClose} title="Körpermaße eintragen" footer={<button className="btn lg block" onClick={save}><Check />Speichern</button>}>
    <Field label="Datum"><input className="input" type="date" max={today} value={date} onChange={e => e.target.value && setDate(e.target.value)} /></Field>
    <p className="tiny faint">Leere Felder bleiben unberührt – du musst nicht alles messen.</p>
    <div className="grid2">{MFIELDS.map(f => <NumField key={f.k} label={`${f.l} (${f.unit})`} value={v[f.k] ?? null} onChange={x => setV({ ...v, [f.k]: x })} step={f.unit === '%' ? 0.5 : 0.5} decimals={1} max={f.unit === '%' ? 60 : 250} placeholder={last && typeof last[f.k] === 'number' ? fmt(last[f.k] as number, 1) : ''} />)}</div>
  </Sheet>;
}
function PhotoAdd({ onClose }: { onClose: () => void }) {
  const { data: d, today } = useApp(); const toast = useToast(); const [view, setView] = useState<'front' | 'side' | 'back'>('front'); const [date, setDate] = useState(today); const [busy, setBusy] = useState(false);
  const w = currentWeight(wpoints(d), today)?.kg;
  const pick = async (f?: File) => { if (!f) return; setBusy(true); try { await savePhoto({ date, view, blob: await shrinkImage(f), weightKg: w }); toast('Foto gespeichert'); onClose(); } catch { toast('Foto konnte nicht gespeichert werden.'); } setBusy(false); };
  return <Sheet open onClose={onClose} title="Fortschrittsfoto">
    <Seg value={view} onChange={setView} options={[{ v: 'front', label: 'Vorne' }, { v: 'side', label: 'Seite' }, { v: 'back', label: 'Hinten' }]} />
    <Field label="Datum"><input className="input" type="date" max={today} value={date} onChange={e => e.target.value && setDate(e.target.value)} /></Field>
    <label className="btn lg block"><Camera />{busy ? 'Speichere …' : 'Kamera öffnen'}<input type="file" accept="image/*" capture="environment" hidden onChange={e => pick(e.target.files?.[0])} /></label>
    <label className="btn secondary block"><ImageIcon />Aus Fotos wählen<input type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} /></label>
    <p className="tiny faint">Das Foto wird verkleinert und nur lokal gespeichert.{w ? ` Dein aktuelles Gewicht (${fmt(w, 1)} kg) wird dazu notiert.` : ''}</p>
  </Sheet>;
}
function PhotoView({ p, onClose }: { p: ProgressPhoto; onClose: () => void }) {
  const toast = useToast(); const [del, setDel] = useState(false);
  return <Sheet open full onClose={onClose} title={`${fmtDateLong(p.date)} · ${p.view === 'front' ? 'Vorne' : p.view === 'side' ? 'Seite' : 'Hinten'}`} footer={<button className="btn danger block" onClick={() => setDel(true)}><Trash2 />Foto löschen</button>}>
    <div className="cmp" style={{ aspectRatio: '3/4' }}><PhotoImg id={p.id} /></div>{p.weightKg && <p className="small muted">Gewicht zu dieser Zeit: {fmt(p.weightKg, 1)} kg</p>}
    <Confirm open={del} onClose={() => setDel(false)} danger title="Foto löschen?" text="Das Foto wird dauerhaft von diesem Gerät entfernt." confirmLabel="Löschen" onConfirm={async () => { await db.photos.delete(p.id); toast('Foto gelöscht'); onClose(); }} />
  </Sheet>;
}
function Compare({ photos, onClose }: { photos: Omit<ProgressPhoto, 'blob'>[]; onClose: () => void }) {
  const [a, setA] = useState(photos[0]?.id); const [b, setB] = useState(photos[photos.length - 1]?.id); const [pos, setPos] = useState(50); const box = useRef<HTMLDivElement>(null); const ua = usePhotoUrl(a), ub = usePhotoUrl(b);
  const move = (x: number) => { const r = box.current!.getBoundingClientRect(); setPos(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100))); };
  const pa = photos.find(p => p.id === a), pb = photos.find(p => p.id === b);
  return <Sheet open full onClose={onClose} title="Vorher / Nachher">
    <div className="grid2"><Field label="Vorher"><select className="select" value={a} onChange={e => setA(e.target.value)}>{photos.map(p => <option key={p.id} value={p.id}>{fmtDateShort(p.date)} · {p.view === 'front' ? 'Vorne' : p.view === 'side' ? 'Seite' : 'Hinten'}</option>)}</select></Field><Field label="Nachher"><select className="select" value={b} onChange={e => setB(e.target.value)}>{photos.map(p => <option key={p.id} value={p.id}>{fmtDateShort(p.date)} · {p.view === 'front' ? 'Vorne' : p.view === 'side' ? 'Seite' : 'Hinten'}</option>)}</select></Field></div>
    <div className="cmp" ref={box} onPointerDown={e => { (e.target as HTMLElement).setPointerCapture?.(e.pointerId); move(e.clientX); }} onPointerMove={e => e.buttons && move(e.clientX)} role="slider" aria-label="Vergleichsregler" aria-valuenow={Math.round(pos)} aria-valuemin={0} aria-valuemax={100} tabIndex={0} onKeyDown={e => { if (e.key === 'ArrowLeft') setPos(p => Math.max(0, p - 5)); if (e.key === 'ArrowRight') setPos(p => Math.min(100, p + 5)); }}>
      {ub && <img src={ub} alt="Nachher" draggable={false} />}{ua && <img src={ua} alt="Vorher" draggable={false} style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} />}<div className="handle" style={{ left: `calc(${pos}% - 1.5px)` }} /></div>
    <div className="spread tiny muted"><span>Vorher: {pa ? fmtDateShort(pa.date) : ''}{pa?.weightKg ? ` · ${fmt(pa.weightKg, 1)} kg` : ''}</span><span>Nachher: {pb ? fmtDateShort(pb.date) : ''}{pb?.weightKg ? ` · ${fmt(pb.weightKg, 1)} kg` : ''}</span></div>
    <p className="tiny faint">Ziehe den Regler. Beurteile Veränderungen nicht nach einzelnen Fotos – Licht, Pose und Pump verändern das Bild stark.</p><span className="hide"><TextField label="" value="" onChange={() => 0} />{WEEKLY_TARGET.beginner[0]}</span>
  </Sheet>;
}
