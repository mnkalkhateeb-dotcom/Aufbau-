import { useMemo, useState } from 'react';
import { Activity, Bed, Check, ChevronRight, Dumbbell, Droplets, Flame, Footprints, Lightbulb, Moon, Pill, Play, Plus, Scale as ScaleIcon, Sparkles, Target, TrendingUp, Utensils, ClipboardCheck, Undo2 } from 'lucide-react';
import { useApp } from '../hooks/useData';
import { Bar, Card, CardTitle, Pill as PillC, Ring, useToast, cx } from '../ui/kit';
import { LineChart, dayX } from '../ui/charts';
import { useUI } from '../ui/globals';
import { go } from '../hooks/useRoute';
import { coachItems } from '../lib/coach';
import { activeSession, avgWeightNow, checkinOn, dayLogOn, dayTotals, estimateMinutes, finishedSessions, lastSessionOverall, planDayForDate, planItems, progressionFor, targetOn, wpoints, sessionDurationSec } from '../lib/derive';
import { dayLabel, weekPlan, programWeek } from '../lib/periodization';
import { currentWeight, forecastGoal, weekCompare, weeklyTargetRange, movingAverageSeries, inWindow } from '../lib/trend';
import { nextGoal } from '../lib/goals';
import { fmt, fmtSigned, fmtLoad } from '../lib/units';
import { addDays, fmtDateShort, fmtDateLong, fmtMonthYear, zonedParts, fmtDuration } from '../lib/dates';
import { addWater, setCreatine } from '../data/services';
import { startTraining } from '../data/actions';
import { readiness } from '../lib/muscles';

const greet = (h: number) => (h < 5 ? 'Gute Nacht' : h < 11 ? 'Guten Morgen' : h < 17 ? 'Guten Tag' : 'Guten Abend');

export function Heute() {
  const { data: d, today, now } = useApp(); const ui = useUI(); const toast = useToast(); const [why, setWhy] = useState(false);
  const hour = zonedParts(now, d.settings.timezone).h; const pts = useMemo(() => wpoints(d), [d.weights]);
  const label = dayLabel(d.profile.startDate, today); const wp = weekPlan(programWeek(d.profile.startDate, today));
  const cur = currentWeight(pts, today); const kg = cur?.kg ?? null; const latest = pts.filter(p => p.date <= today).pop();
  const start = d.profile.startWeightKg; const goal = nextGoal(d.profile, kg ?? start);
  const fc = goal ? forecastGoal(pts, today, goal.goal, { minPct: d.profile.gainPctMin, maxPct: d.profile.gainPctMax }) : null;
  const cmp = weekCompare(pts, today, 3); const rng = cmp ? weeklyTargetRange(cmp.curAvg, d.profile.gainPctMin, d.profile.gainPctMax) : null;
  const inBand = cmp && rng ? cmp.deltaKg >= rng.min && cmp.deltaKg <= rng.max : null;
  const items = useMemo(() => coachItems(d, { today, hour }), [d, today, hour]); const top = items[0];
  const t = targetOn(d, today); const tot = dayTotals(d, today); const log = dayLogOn(d, today); const ci = checkinOn(d, today);
  const pd = planDayForDate(d, today); const act = activeSession(d); const doneToday = finishedSessions(d).some(s => s.date === today && s.status === 'completed');
  const tItems = pd && pd.type === 'train' ? planItems(d, pd.id, today) : []; const mins = estimateMinutes(tItems.map(i => ({ sets: i.sets, restSec: i.pe.restSec })));
  const lastS = lastSessionOverall(d); const rd = readiness(ci);
  const rem = { kcal: t.kcal - tot.kcal, protein: t.protein - tot.protein, carbs: t.carbs - tot.carbs, fat: t.fat - tot.fat };
  const series = useMemo(() => { const w = inWindow(pts, today, 42); const ma = movingAverageSeries(pts, 7, 3).filter((x): x is NonNullable<typeof x> => !!x && x.date >= addDays(today, -41));
    return [{ id: 'd', label: 'Tageswert', color: 'var(--tx-3)', kind: 'dots' as const, points: w.map(p => ({ x: dayX(p.date), y: p.kg })) }, { id: 't', label: 'Ø 7 Tage', color: 'var(--accent)', kind: 'line' as const, points: ma.map(p => ({ x: dayX(p.date), y: p.kg })) }]; }, [pts, today]);
  const forecastTxt = fc?.kind === 'ok' && fc.date ? `Prognose ${fmtMonthYear(fc.date)}` : fc?.kind === 'reached' ? 'Ziel erreicht' : null;

  const Hero = <Card className="hero pad-lg" key="hero">
    <div className="spread" style={{ alignItems: 'flex-start' }}>
      <div><div className="eyebrow">{latest ? (latest.date === today ? 'Aktuelles Gewicht' : `Letzte Messung · ${fmtDateShort(latest.date)}`) : 'Aktuelles Gewicht'}</div>
        <div className="display num" style={{ marginTop: 8 }}>{latest ? fmt(latest.kg, 1) : fmt(start, 1)}<span className="h2 muted" style={{ marginLeft: 6 }}>kg</span></div>
      </div>
      <div className="stack-sm" style={{ alignItems: 'flex-end' }}>
        {cmp ? <PillC tone={inBand ? 'good' : 'warn'} icon={<TrendingUp />}>{fmtSigned(cmp.deltaKg, 2)} kg / Woche</PillC> : <PillC icon={<TrendingUp />}>Trend ab 3 Messungen</PillC>}
        {cur && <div className="tiny muted num">Ø 7 Tage {fmt(cur.kg, 1)} kg</div>}
      </div>
    </div>
    {!latest && <div className="small muted" style={{ marginTop: 8 }}>Startgewicht aus deinem Profil – trage heute dein erstes Gewicht ein.</div>}
    <div className="grid2" style={{ marginTop: 16 }}>
      <div className="stat"><div className="v num">{kg !== null ? fmtSigned(kg - start, 1) : '–'}<span className="small muted"> kg</span></div><div className="l">Seit Start ({fmt(start, 1)} kg)</div></div>
      <div className="stat"><div className="v num">{goal ? fmt(goal.goal, 1) : '–'}<span className="small muted"> kg</span></div><div className="l">{goal ? `Nächstes Ziel${forecastTxt ? ' · ' + forecastTxt : ''}` : 'Alle Ziele erreicht'}</div></div>
    </div>
    {goal && kg !== null && <div style={{ marginTop: 14 }}><Bar value={Math.max(0, kg - start)} max={goal.goal - start} thick /><div className="spread tiny muted" style={{ marginTop: 6 }}><span>{fmt(start, 1)}</span><b className="num" style={{ color: 'var(--tx)' }}>Noch {fmt(Math.max(0, goal.goal - kg), 1)} kg bis zum Ziel</b><span>{fmt(goal.goal, 1)}</span></div></div>}
    {pts.length >= 2 && <div style={{ marginTop: 14, marginInline: -4 }}><LineChart series={series} height={130} legend={false} unit=" kg" ariaLabel="Gewichtsverlauf der letzten 6 Wochen" yTicks={3} /></div>}
    {pts.length >= 2 && <div className="tiny muted" style={{ marginTop: 4 }}>{inBand === null ? 'Für die Trendbewertung brauche ich mindestens 3 Messungen pro Woche.' : inBand ? `Im Zielbereich (${fmt(rng!.min * 1000, 0)}–${fmt(rng!.max * 1000, 0)} g pro Woche).` : cmp!.deltaKg < rng!.min ? `Unter dem Zielbereich (${fmt(rng!.min * 1000, 0)}–${fmt(rng!.max * 1000, 0)} g pro Woche).` : `Über dem Zielbereich (${fmt(rng!.min * 1000, 0)}–${fmt(rng!.max * 1000, 0)} g pro Woche).`}</div>}
  </Card>;

  const Quick = <div className="grid3" key="quick">
    {[
      { l: 'Gewicht', i: <ScaleIcon />, f: () => ui.openWeight(), done: d.weights.some(w => w.date === today) },
      { l: 'Mahlzeit', i: <Utensils />, f: () => go('/ernaehrung#add') },
      { l: act ? 'Fortsetzen' : 'Training', i: <Dumbbell />, f: () => act ? go('/training/session') : pd?.type === 'train' && !doneToday ? startTraining(pd.id, today) : go('/training'), accent: true },
      { l: '+250 ml', i: <Droplets />, f: () => { addWater(today, 250); toast('+250 ml Wasser', { label: 'Rückgängig', run: () => addWater(today, -250) }); } },
      { l: 'Kreatin', i: <Pill />, f: () => { setCreatine(today, !log?.creatine); toast(log?.creatine ? 'Kreatin zurückgenommen' : 'Kreatin genommen'); }, done: !!log?.creatine },
      { l: 'Check-in', i: <ClipboardCheck />, f: () => ui.openCheckIn(), done: !!ci && !ci.skipped },
    ].map(a => <button key={a.l} className={cx('card tight tap', a.accent && 'note')} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minHeight: 74, justifyContent: 'center', position: 'relative' }} onClick={a.f}>
      <span style={{ color: a.accent || a.done ? 'var(--accent)' : 'var(--tx-2)' }}>{a.i}</span><span className="small" style={{ fontWeight: 650 }}>{a.l}</span>{a.done && <Check style={{ position: 'absolute', top: 7, right: 7, width: 14, height: 14, color: 'var(--accent)' }} />}</button>)}
  </div>;

  const Rec = top && <Card key="rec" className={cx(top.tone === 'warn' && 'warnc', top.tone === 'action' && 'note')}>
    <CardTitle icon={<Lightbulb size={14} />} right={top.why.length > 0 ? <button className="linkbtn" onClick={() => setWhy(!why)}>{why ? 'Weniger' : 'Warum?'}</button> : undefined}>Empfehlung des Tages</CardTitle>
    <div className="h2">{top.title}</div><p className="muted" style={{ marginTop: 6 }}>{top.text}</p>
    {why && <ul className="small muted" style={{ margin: '10px 0 0', paddingLeft: 18, display: 'grid', gap: 4 }}>{top.why.map((w, i) => <li key={i}>{w}</li>)}</ul>}
    {top.cta && <button className="btn sm" style={{ marginTop: 12 }} onClick={() => { const c = top.cta!.to; if (c === 'weight') ui.openWeight(); else if (c === 'checkin') ui.openCheckIn(); else if (c === 'creatine') setCreatine(today, true); else if (c === '/training' && pd?.type === 'train' && !doneToday && top.id === 'train') startTraining(pd.id, today); else go(c); }}>{top.cta.label}<ChevronRight /></button>}
  </Card>;

  const Train = <Card key="train">
    <CardTitle icon={<Dumbbell size={14} />} right={<PillC tone="info">Woche {wp.week} · RIR {wp.rir}</PillC>}>Heutiges Training</CardTitle>
    {act ? <>
      <div className="h2">{act.dayName} läuft</div><p className="muted small">{act.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0)} Sätze erledigt · {fmtDuration(sessionDurationSec(act, now))}</p>
      <button className="btn block lg" style={{ marginTop: 12 }} onClick={() => go('/training/session')}><Play />Training fortsetzen</button></>
    : pd?.type === 'train' ? <>
      <div className="spread"><div><div className="h2">{pd.name}</div><div className="small muted">{pd.focus}</div></div>{doneToday && <PillC tone="good" icon={<Check />}>Erledigt</PillC>}</div>
      <div className="grid3" style={{ margin: '12px 0' }}><div className="stat"><div className="v num">{tItems.length}</div><div className="l">Übungen</div></div><div className="stat"><div className="v num">~{mins}</div><div className="l">Minuten</div></div><div className="stat"><div className="v num">{tItems.reduce((n, i) => n + i.sets, 0)}</div><div className="l">Arbeitssätze</div></div></div>
      <div className="list">{tItems.slice(0, 4).map(it => { const r = progressionFor(d, it, today); return <div key={it.pe.id} className="li" style={{ minHeight: 46 }}><div className="grow"><div style={{ fontWeight: 600 }}>{it.ex.nameDe}</div><div className="tiny muted num">{it.sets} × {it.pe.repMin}–{it.pe.repMax}</div></div><div className="right">{r.weight !== undefined ? <><div className="num" style={{ fontWeight: 700 }}>{fmtLoad(r.weight)} kg</div><div className="tiny faint">{r.kind === 'increase' ? 'Steigerung' : r.kind === 'reduce' ? 'Reduktion' : 'Halten'}</div></> : <div className="tiny faint">Gewicht finden</div>}</div></div>; })}{tItems.length > 4 && <button className="li tap" onClick={() => go('/training')}><span className="grow muted small">+{tItems.length - 4} weitere Übungen</span><ChevronRight size={18} /></button>}</div>
      {lastS && <p className="tiny faint" style={{ margin: '8px 0 0' }}>Letztes Training: {lastS.dayName}, {fmtDateLong(lastS.date)}</p>}
      {!doneToday && <button className="btn block lg" style={{ marginTop: 12 }} onClick={() => startTraining(pd.id, today)}><Play />Training starten</button>}</>
    : <><div className="h2">Regenerationstag</div><p className="muted" style={{ marginTop: 6 }}>Heute wächst du. Bleib bei Ernährung, Schlaf und Kreatin konsequent.</p>{lastS && <p className="tiny faint" style={{ marginTop: 8 }}>Letztes Training: {lastS.dayName}, {fmtDateLong(lastS.date)}</p>}<button className="btn secondary sm" style={{ marginTop: 12 }} onClick={() => go('/training')}>Wochenplan ansehen</button></>}
  </Card>;

  const macro = (nm: string, v: number, tg: number, col: string) => <div className="macro-row" key={nm}><span className="nm"><i className="dot" style={{ background: col }} />{nm}</span><Bar value={v} max={tg} color={col} over={v > tg * 1.1} /><span className="small num right" style={{ minWidth: 86 }}><b>{fmt(v)}</b><span className="muted"> / {fmt(tg)} g</span></span></div>;
  const Nutri = <Card key="nutri">
    <CardTitle icon={<Flame size={14} />} right={<button className="linkbtn" onClick={() => go('/ernaehrung')}>Tagebuch<ChevronRight size={16} /></button>}>Ernährung heute</CardTitle>
    <div className="row" style={{ gap: 18 }}>
      <Ring value={tot.kcal} max={t.kcal} size={118} stroke={11}><div className="big num" style={{ fontSize: 24 }}>{fmt(Math.max(0, rem.kcal))}</div><div className="tiny muted">kcal übrig</div></Ring>
      <div className="grow stack-sm"><div className="spread"><span className="muted small">Kalorien</span><span className="num small"><b>{fmt(tot.kcal)}</b><span className="muted"> / {fmt(t.kcal)}</span></span></div>
        <div className="muted small">{rem.kcal >= 0 ? `Noch ${fmt(rem.kcal)} kcal bis zum Ziel.` : `${fmt(-rem.kcal)} kcal über dem Ziel.`}</div>
        <button className="btn sm secondary" style={{ alignSelf: 'flex-start' }} onClick={() => go('/ernaehrung#add')}><Plus />Mahlzeit</button></div></div>
    <div className="stack-sm" style={{ marginTop: 16 }}>{macro('Protein', tot.protein, t.protein, 'var(--c-protein)')}{macro('Kohlenhydrate', tot.carbs, t.carbs, 'var(--c-carb)')}{macro('Fett', tot.fat, t.fat, 'var(--c-fat)')}</div>
    {tot.kcal > 0 && (rem.kcal > 100 || rem.protein > 5) && <div className="insight" style={{ marginTop: 14 }}><Sparkles /><span>Dir fehlen heute noch <b>{fmt(Math.max(0, rem.kcal))} kcal</b>, <b>{fmt(Math.max(0, rem.protein))} g Protein</b>, <b>{fmt(Math.max(0, rem.carbs))} g Kohlenhydrate</b> und <b>{fmt(Math.max(0, rem.fat))} g Fett</b>.</span></div>}
    {tot.kcal === 0 && <div className="insight" style={{ marginTop: 14 }}><Utensils /><span>Noch nichts eingetragen. Ziel heute: {fmt(t.kcal)} kcal, {fmt(t.protein)} g Protein.</span></div>}
    <div className="divider" />
    <div className="grid2">
      <div><div className="spread"><span className="small muted"><Droplets size={14} style={{ display: 'inline', verticalAlign: -2 }} /> Wasser</span><b className="small num">{fmt((log?.waterMl ?? 0) / 1000, 2)} / {fmt(d.settings.waterTargetMl / 1000, 1)} l</b></div><div style={{ margin: '8px 0' }}><Bar value={log?.waterMl ?? 0} max={d.settings.waterTargetMl} color="var(--info)" /></div><div className="row" style={{ gap: 6 }}><button className="chip" onClick={() => addWater(today, 250)}>+250</button><button className="chip" onClick={() => addWater(today, 500)}>+500</button><button className="iconbtn plain" style={{ width: 36, height: 36 }} aria-label="Wasser zurücknehmen" onClick={() => addWater(today, -250)}><Undo2 size={17} /></button></div></div>
      <div><div className="spread"><span className="small muted"><Pill size={14} style={{ display: 'inline', verticalAlign: -2 }} /> Kreatin</span><b className="small">{log?.creatine ? 'genommen' : 'offen'}</b></div><button className={cx('btn sm block', log?.creatine ? 'secondary' : '')} style={{ marginTop: 8 }} onClick={() => setCreatine(today, !log?.creatine)}>{log?.creatine ? <><Check />{fmt(d.settings.creatineDoseG)} g genommen</> : `${fmt(d.settings.creatineDoseG)} g genommen`}</button></div>
    </div></Card>;

  const Recov = <Card key="rec2">
    <CardTitle icon={<Moon size={14} />} right={<button className="linkbtn" onClick={() => ui.openCheckIn()}>{ci && !ci.skipped ? 'Bearbeiten' : 'Check-in'}</button>}>Schlaf & Regeneration</CardTitle>
    {!ci || ci.skipped ? <div className="small muted">Noch kein Check-in für heute. Schlaf, Erholung und Muskelkater fließen in deinen Erholungsstatus ein.</div> : <div className="grid2">
      <div className="stat"><div className="v num">{ci.sleepHours !== undefined ? fmt(ci.sleepHours, 1) : '–'}<span className="small muted"> h</span></div><div className="l">Schlaf (Ziel {fmt(d.settings.sleepTargetH, 1)} h)</div></div>
      <div className="stat"><div className="v num">{rd ? rd.score : '–'}<span className="small muted">{rd ? ' %' : ''}</span></div><div className="l">{rd ? `Erholung · ${rd.label}` : 'Erholung (zu wenig Angaben)'}</div></div></div>}
    {ci?.steps !== undefined && ci.steps > 0 && <div className="kv" style={{ marginTop: 8 }}><span><Footprints size={14} style={{ display: 'inline', verticalAlign: -2 }} /> Schritte</span><b>{fmt(ci.steps)}</b></div>}
    {rd && <p className="tiny faint" style={{ margin: '8px 0 0' }}>Orientierungswert aus deinen Angaben – keine medizinische Messung.</p>}
  </Card>;

  const phaseOrder = (hour >= 16 && hour < 21 && pd?.type === 'train' && !doneToday && !act) || act ? [Train, Nutri, Recov] : hour >= 20 ? [Nutri, Recov, Train] : hour < 11 ? [Train, Nutri, Recov] : [Nutri, Train, Recov];
  const sub = hour < 11 ? 'Fokus: Gewicht, Schlaf und Tagesplanung' : act ? 'Training läuft' : hour >= 16 && hour < 21 && pd?.type === 'train' && !doneToday ? 'Fokus: Pre-Workout & Training' : hour >= 20 ? 'Fokus: Tagesbilanz & Regeneration' : 'Fokus: Ernährung & Training';
  return <div className="page">
    <div className="page-head"><div className="eyebrow">{fmtDateLong(today)}</div><h1 className="h1">{greet(hour)}{d.profile.name ? `, ${d.profile.name}` : ''}</h1><div className="muted small">{label.text}</div><div className="tiny faint">{sub}</div></div>
    {act && <Card className="note tap" onClick={() => go('/training/session')}><div className="spread"><div className="row"><Activity color="var(--accent)" /><div><div className="h3">Training läuft</div><div className="tiny muted">{act.dayName} · {fmtDuration(sessionDurationSec(act, now))}</div></div></div><ChevronRight /></div></Card>}
    {Hero}{Rec}{Quick}{phaseOrder}
    <div className="tiny faint center" style={{ padding: '4px 0 8px' }}><Target size={12} style={{ display: 'inline', verticalAlign: -1 }} /> Alle Werte stammen aus deinen gespeicherten Daten. Schätzungen sind gekennzeichnet.</div>
  </div>;
}
