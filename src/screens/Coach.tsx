import { useMemo, useState } from 'react';
import { Award, Check, ChevronDown, ChevronUp, FileDown, History, Lightbulb, RefreshCw, Sparkles, Undo2, X, Target, CalendarRange, Info } from 'lucide-react';
import { useApp } from '../hooks/useData';
import { Bar, Card, CardTitle, Confirm, Empty, NumField, PageHead, Pill, Sheet, Switch, useToast, cx } from '../ui/kit';
import { go } from '../hooks/useRoute';
import { coachItems, adherence14, type CoachItem } from '../lib/coach';
import { evaluate, targetOn, checkinOn } from '../lib/derive';
import { acceptAdjustment, customAdjustment, declineAdjustment, regenerateReport, undoLastChange } from '../data/services';
import { db } from '../data/db';
import { buildWeeklyReport, type WeeklyReportData } from '../lib/report';
import { evaluateAchievements } from '../lib/achievements';
import { blockDone, programDay, weekPlan, programWeek } from '../lib/periodization';
import { fmt, fmtSigned } from '../lib/units';
import { addDays, fmtDateLong, fmtDateShort, zonedParts } from '../lib/dates';
import { useUI } from '../ui/globals';
import { readiness } from '../lib/muscles';
import { pdfReport, saveFile } from '../lib/exporters';

const toneOf = (t: CoachItem['tone']) => (t === 'good' ? 'good' : t === 'warn' ? 'warn' : t === 'action' ? 'info' : undefined);
const bandText: Record<string, string> = { loss: 'Gewichtsverlust', veryLow: 'Sehr langsame Zunahme', low: 'Etwas zu langsam', ok: 'Im Zielbereich', high: 'Etwas schnell', tooFast: 'Zu schnell' };

export function Coach() {
  const { data: d, today, now } = useApp(); const toast = useToast(); const ui = useUI(); const hour = zonedParts(now, d.settings.timezone).h;
  const items = useMemo(() => coachItems(d, { today, hour }), [d, today, hour]); const ev = useMemo(() => evaluate(d, today), [d, today]);
  const [open, setOpen] = useState<string | null>(null); const [custom, setCustom] = useState<{ id: string; kcal: number | null } | null>(null); const [undo, setUndo] = useState(false); const [rep, setRep] = useState<string | null>(null);
  const pending = d.adjustments.filter(a => a.status === 'pending').sort((a, b) => b.createdAt - a.createdAt)[0];
  const hist = d.adjustments.filter(a => a.status !== 'pending' && a.status !== 'superseded').sort((a, b) => b.createdAt - a.createdAt);
  const ms = useMemo(() => evaluateAchievements(d, today), [d, today]); const ad = adherence14(d, today); const ready = readiness(checkinOn(d, today));
  const t = targetOn(d, today); const canUndo = d.targets.filter(x => x.source !== 'start' && x.source !== 'undo').length > 0;
  const reports = [...d.reports].sort((a, b) => b.weekStart.localeCompare(a.weekStart)); const wp = weekPlan(programWeek(d.profile.startDate, today));
  const act = (c: NonNullable<CoachItem['cta']>) => { if (c.to === 'weight') ui.openWeight(); else if (c.to === 'checkin') ui.openCheckIn(); else go(c.to.startsWith('/') ? c.to : '/' + c.to); };
  return <div className="page">
    <PageHead eyebrow="Regelbasiert & nachvollziehbar" title="Coach" />
    <Card className="note"><div className="row" style={{ gap: 12 }}><div className="ico"><Info /></div><p className="small" style={{ margin: 0 }}>Dein Coach rechnet mit deinen echten Daten nach festen Regeln – keine KI-Vermutungen. Zu jeder Empfehlung zeigt „Warum?“ die Grundlage. Fehlen Daten, sagt er das.</p></div></Card>

    <Card>
      <CardTitle icon={<Target />} right={<Pill tone={pending ? 'info' : ev.status === 'recommend' ? 'info' : undefined}>{pending ? 'Empfehlung offen' : ev.status === 'observe' || ev.status === 'insufficient' ? 'Beobachtung' : ev.status === 'hold' ? 'Beibehalten' : 'Prüfung'}</Pill>}>Kalorienziel</CardTitle>
      <div className="row" style={{ gap: 14, alignItems: 'baseline' }}><div className="h1 num">{fmt(t.kcal)}</div><div className="muted">kcal / Tag · {fmt(t.protein)} g P · {fmt(t.carbs)} g KH · {fmt(t.fat)} g F</div></div>
      {pending ? <div className="rec" style={{ marginTop: 12 }}>
        <div className="h3">{pending.headline}</div>
        <div className="num" style={{ fontSize: 22, fontWeight: 700, margin: '6px 0' }}>{fmt(pending.baseKcal)} → {fmt(pending.baseKcal + pending.deltaKcal)} kcal <span className="small" style={{ color: pending.deltaKcal > 0 ? 'var(--accent)' : 'var(--warn)' }}>({fmtSigned(pending.deltaKcal, 0)})</span></div>
        {pending.optional && <p className="tiny muted">Optional – die Daten sprechen eher für Beobachten.</p>}
        <ul className="bullets small">{pending.explanation.map((x, i) => <li key={i}>{x}</li>)}</ul>
        <div className="row wrap" style={{ gap: 8, marginTop: 8 }}><button className="btn" onClick={async () => { await acceptAdjustment(pending.id, today); toast('Neues Kalorienziel gilt ab heute'); }}><Check />Übernehmen</button><button className="btn secondary" onClick={() => setCustom({ id: pending.id, kcal: pending.baseKcal + pending.deltaKcal })}>Eigener Wert</button><button className="btn ghost" onClick={async () => { await declineAdjustment(pending.id); toast('Kalorienziel bleibt unverändert'); }}><X />Beibehalten</button></div>
        <p className="tiny faint" style={{ marginTop: 8 }}>Macros werden dabei passend neu berechnet. Frühere Tage bleiben unverändert.</p></div>
        : <div style={{ marginTop: 10 }}><div className="h3">{ev.headline}</div><ul className="bullets small muted">{ev.explanation.map((x, i) => <li key={i}>{x}</li>)}</ul>
          {ev.blockers.length > 0 && ev.status !== 'recommend' && false}
          <div className="grid3" style={{ marginTop: 10 }}><div className="stat"><div className="v num">{ev.metrics.ratePctWeek !== null ? fmtSigned(ev.metrics.ratePctWeek, 2) + ' %' : '–'}</div><div className="l">Wochenänderung</div></div><div className="stat"><div className="v num">{ev.metrics.adherence !== null ? fmt(ev.metrics.adherence * 100) + ' %' : '–'}</div><div className="l">Zieltreue</div></div><div className="stat"><div className="v num">{ev.metrics.documentedDays}</div><div className="l">Dok. Tage</div></div></div>
          {ev.band && <p className="tiny muted" style={{ marginTop: 8 }}>Einordnung: <b>{bandText[ev.band]}</b> (Zielbereich {fmt(d.profile.gainPctMin, 2)}–{fmt(d.profile.gainPctMax, 2)} % pro Woche).</p>}</div>}
      <div className="spread" style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}><div><div style={{ fontWeight: 600 }}>Automatisch anpassen</div><div className="tiny muted">Übernimmt nur eindeutige Empfehlungen selbst – mit Protokoll und Rückgängig.</div></div><Switch on={d.settings.autoCalorieAdjust} onChange={v => db.settings.update('settings', { autoCalorieAdjust: v })} label="Automatische Anpassung" /></div>
      {canUndo && <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={() => setUndo(true)}><Undo2 />Letzte Änderung rückgängig</button>}
    </Card>

    <Card><CardTitle icon={<Lightbulb />}>Empfehlungen für dich</CardTitle>
      {items.length === 0 ? <Empty icon={<Sparkles />} title="Alles im grünen Bereich" text="Aktuell gibt es nichts zu tun. Tracke weiter – der Coach meldet sich, wenn es etwas Relevantes gibt." /> :
        <div className="stack-sm">{items.map(i => <div key={i.id} className={cx('coach-item', i.tone)}><div className="spread" style={{ alignItems: 'flex-start', gap: 10 }}><div className="grow"><div style={{ fontWeight: 650 }}>{i.title}</div><div className="small muted" style={{ marginTop: 2 }}>{i.text}</div></div><Pill tone={toneOf(i.tone)}>{i.topic === 'ernaehrung' ? 'Ernährung' : i.topic === 'gewicht' ? 'Gewicht' : i.topic === 'regeneration' ? 'Erholung' : i.topic === 'daten' ? 'Daten' : 'Training'}</Pill></div>
          <div className="row" style={{ gap: 8, marginTop: 8 }}>{i.cta && <button className="btn sm" onClick={() => act(i.cta!)}>{i.cta.label}</button>}<button className="btn ghost sm" onClick={() => setOpen(open === i.id ? null : i.id)}>Warum?{open === i.id ? <ChevronUp /> : <ChevronDown />}</button></div>
          {open === i.id && <ul className="bullets tiny muted" style={{ marginTop: 8 }}>{i.why.map((w, k) => <li key={k}>{w}</li>)}</ul>}</div>)}</div>}
    </Card>

    <Card><CardTitle icon={<CalendarRange />}>Trainingsblock</CardTitle>
      <div className="spread"><div><div className="h3">Woche {wp.week} · {wp.label}</div><div className="small muted">{wp.focus}</div></div><Pill tone="info">RIR {wp.rir}</Pill></div>
      <div style={{ margin: '10px 0 4px' }}><Bar value={Math.min(84, programDay(d.profile.startDate, today))} max={84} thick /></div><div className="tiny muted">{blockDone(d.profile.startDate, today) ? 'Die ersten 12 Wochen sind abgeschlossen – dein Plan läuft jetzt dauerhaft mit individueller Progression.' : `Tag ${Math.min(84, programDay(d.profile.startDate, today))} von 84 der Einstiegsphase.`}</div>
      {blockDone(d.profile.startDate, today) && <BlockEval />}
    </Card>

    {(ready || ad !== null) && <Card><CardTitle>Heute im Blick</CardTitle><div className="grid2">{ready && <div className="stat"><div className="v num">{ready.score}</div><div className="l">Bereitschaft · {ready.label}</div></div>}{ad !== null && <div className="stat"><div className="v num">{fmt(ad * 100)} %</div><div className="l">Zieltreue (14 Tage)</div></div>}</div>{ready && <p className="tiny muted" style={{ marginTop: 8 }}>{ready.factors.join(' · ')}</p>}</Card>}

    <Card><CardTitle icon={<FileDown />}>Wochenberichte</CardTitle>
      {reports.length === 0 ? <Empty icon={<FileDown />} title="Noch kein Bericht" text="Jeden Sonntag entsteht automatisch ein Wochenbericht, sobald Daten vorliegen." /> : <div className="list">{reports.slice(0, 12).map(r => <button key={r.weekStart} className="li tap" onClick={() => setRep(r.weekStart)}><div className="grow" style={{ textAlign: 'left' }}><div style={{ fontWeight: 600 }}>{fmtDateShort(r.weekStart)} – {fmtDateShort(addDays(r.weekStart, 6))}</div><div className="tiny muted">{(r.data as WeeklyReportData).sessionsDone}/{(r.data as WeeklyReportData).sessionsPlanned} Trainings · {(r.data as WeeklyReportData).currentWeight ? fmt((r.data as WeeklyReportData).currentWeight, 1) + ' kg' : 'kein Gewicht'}</div></div></button>)}</div>}
    </Card>

    <Card><CardTitle icon={<Award />}>Meilensteine</CardTitle><p className="tiny muted" style={{ marginTop: -6, marginBottom: 8 }}>Gewichtsmeilensteine zählen erst, wenn der 7-Tage-Trend sie bestätigt – nicht schon durch einen einzelnen Wert.</p>
      <div className="list">{ms.map(m => <div key={m.id} className="li"><div className={cx('ico', m.unlocked && 'on')} style={m.unlocked ? { background: 'var(--accent-soft)', color: 'var(--accent)' } : undefined}><Award /></div><div className="grow"><div style={{ fontWeight: 600 }}>{m.title}</div><div className="tiny muted">{m.unlocked ? (m.detail ?? m.desc) : (m.pending ?? m.desc)}</div>{!m.unlocked && m.progress !== undefined && <Bar value={m.progress} max={1} />}</div>{m.unlocked && <Pill tone="good">erreicht</Pill>}</div>)}</div></Card>

    <Card><CardTitle icon={<History />}>Verlauf der Kalorienziele</CardTitle>
      <div className="list">{[...d.targets].sort((a, b) => b.createdAt - a.createdAt).slice(0, 12).map(x => <div key={x.id} className="li"><div className="grow"><div style={{ fontWeight: 600 }} className="num">{fmt(x.kcal)} kcal <span className="tiny muted">· ab {fmtDateShort(x.effectiveFrom)}</span></div><div className="tiny muted">{x.reason}</div></div></div>)}</div>
      {hist.length > 0 && <><div className="eyebrow" style={{ margin: '12px 0 4px' }}>Empfehlungen</div><div className="list">{hist.slice(0, 10).map(a => <div key={a.id} className="li"><div className="grow"><div style={{ fontWeight: 600 }}>{a.headline}</div><div className="tiny muted">{fmtDateShort(a.asOf)} · {fmt(a.baseKcal)} → {fmt(a.toKcal)} kcal</div></div><Pill tone={a.status === 'accepted' || a.status === 'auto' ? 'good' : a.status === 'undone' ? 'warn' : undefined}>{({ accepted: 'übernommen', auto: 'automatisch', declined: 'beibehalten', custom: 'eigener Wert', undone: 'zurückgenommen' } as Record<string, string>)[a.status] ?? a.status}</Pill></div>)}</div></>}
    </Card>

    <Sheet open={!!custom} onClose={() => setCustom(null)} title="Eigener Kalorienwert" footer={<button className="btn lg block" onClick={async () => { if (!custom?.kcal) return; await customAdjustment(custom.id, custom.kcal, today); setCustom(null); toast('Eigenes Kalorienziel gespeichert'); }}><Check />Übernehmen</button>}>
      <NumField label="Kalorien pro Tag" value={custom?.kcal ?? null} onChange={v => setCustom(c => c && { ...c, kcal: v })} step={50} bigStep={100} min={1200} max={6000} unit="kcal" autoFocus /><p className="tiny faint">Macros werden automatisch passend berechnet.</p></Sheet>
    <Confirm open={undo} onClose={() => setUndo(false)} title="Letzte Änderung rückgängig?" text="Das vorherige Kalorien- und Makroziel gilt dann ab heute wieder. Vergangene Tage bleiben unverändert." confirmLabel="Rückgängig machen" onConfirm={async () => { const ok = await undoLastChange(today); toast(ok ? 'Änderung zurückgenommen' : 'Nichts zum Zurücknehmen'); }} />
    {rep && <ReportSheet weekStart={rep} onClose={() => setRep(null)} />}
    <span className="hide">{fmtDateLong.name}{regenerateReport.name}{buildWeeklyReport.name}</span>
  </div>;
}

function BlockEval() {
  const { data: d, today } = useApp(); const wts = d.weights.filter(w => w.date >= d.profile.startDate).sort((a, b) => a.date.localeCompare(b.date)); const done = d.sessions.filter(s => s.status === 'completed').length;
  const first = wts[0], last = wts[wts.length - 1]; const planned = Math.round(84 / 7 * d.planDays.filter(p => p.type === 'train').length);
  return <div className="note card flat" style={{ marginTop: 12 }}><div className="h3">Auswertung der ersten 12 Wochen</div><ul className="bullets small"><li>{done} von ca. {planned} geplanten Trainings abgeschlossen ({fmt(Math.min(100, (done / Math.max(1, planned)) * 100))} %).</li>{first && last && first.date !== last.date ? <li>Gewicht: {fmt(first.kg, 1)} → {fmt(last.kg, 1)} kg ({fmtSigned(last.kg - first.kg, 1)} kg). Das ist Körpergewicht, nicht automatisch Muskelmasse.</li> : <li>Zu wenig Gewichtsdaten für eine Bilanz.</li>}<li>Nächster Schritt: Plan beibehalten, Progression je Übung nutzen und alle 4–6 Wochen einen Erholungs-Check (leichtere Woche) erwägen.</li></ul><span className="hide">{today}</span></div>;
}

function ReportSheet({ weekStart, onClose }: { weekStart: string; onClose: () => void }) {
  const { data: d } = useApp(); const toast = useToast(); const r = d.reports.find(x => x.weekStart === weekStart); const x = r?.data as WeeklyReportData | undefined; const [busy, setBusy] = useState(false);
  if (!x) return null;
  const rows: [string, string][] = [['Gewicht (7-Tage-Schnitt)', x.currentWeight ? fmt(x.currentWeight, 1) + ' kg' : '–'], ['Veränderung zur Vorwoche', x.weekTrendKg !== null ? fmtSigned(x.weekTrendKg * 1000, 0) + ' g' : '–'], ['Seit Start', x.change !== null ? fmtSigned(x.change, 1) + ' kg' : '–'], ['Trainings', `${x.sessionsDone} von ${x.sessionsPlanned}`], ['Ø Kalorien', x.avgKcal ? fmt(x.avgKcal) + ' kcal' : '–'], ['Ø Protein', x.avgProtein ? fmt(x.avgProtein) + ' g' : '–'], ['Dokumentierte Tage', `${x.documentedDays} von 7`], ['Ø Schlaf', x.avgSleep ? fmt(x.avgSleep, 1) + ' h' : '–'], ['Bestleistungen', String(x.prs)], ...(x.waist ? [['Taille', `${fmt(x.waist.cm, 1)} cm`] as [string, string]] : [])];
  return <Sheet open onClose={onClose} full title={`Woche ${x.week} · ${fmtDateShort(x.weekStart)} – ${fmtDateShort(x.weekEnd)}`} footer={<><button className="btn secondary" disabled={busy} onClick={async () => { await regenerateReport(weekStart); toast('Bericht neu berechnet'); }}><RefreshCw />Neu berechnen</button><button className="btn grow" disabled={busy} onClick={async () => { setBusy(true); try { const b = await pdfReport(); await saveFile(b, `AUFBAU-Bericht-${weekStart}.pdf`); } catch { toast('PDF konnte nicht erstellt werden.'); } setBusy(false); }}><FileDown />{busy ? 'Erstelle …' : 'Als PDF'}</button></>}>
    <div className="list card" style={{ padding: '2px 14px' }}>{rows.map(([k, v]) => <div key={k} className="kv"><span className="muted">{k}</span><b className="num">{v}</b></div>)}</div>
    <div className="eyebrow">Einschätzung</div><div className="stack-sm">{x.assessment.map((a, i) => <div key={i} className={cx('coach-item', a.tone)}><div className="small">{a.text}</div></div>)}</div>
    <div className="eyebrow">Nächste Woche</div><div className="card flat"><div className="small"><b>Ziel:</b> {fmt(x.next.kcal)} kcal · {fmt(x.next.protein)} g P · {fmt(x.next.carbs)} g KH · {fmt(x.next.fat)} g F</div><ul className="bullets small muted">{x.next.progressions.map((p, i) => <li key={i}>{p}</li>)}<li>{x.next.recovery}</li></ul></div>
  </Sheet>;
}
