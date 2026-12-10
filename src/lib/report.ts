import type { AppData } from '../data/appData';
import type { DateKey } from '../data/types';
import { addDays, range, weekdayOf } from './dates';
import { currentWeight, weekCompare, windowAvg, weeklyTargetRange } from './trend';
import { dayTotals, evaluate, finishedSessions, planDayForDate, planItems, progressionFor, targetOn, wpoints, nutriMap } from './derive';
import { findPRs } from './records';
import { programWeek } from './periodization';
import { fmt, fmtLoad, mean } from './units';

export interface WeeklyReportData {
  weekStart: DateKey; weekEnd: DateKey; week: number; startWeight: number; currentWeight: number | null; change: number | null; weekTrendKg: number | null;
  sessionsDone: number; sessionsPlanned: number; avgKcal: number | null; avgProtein: number | null; documentedDays: number; avgSleep: number | null; prs: number;
  assessment: { tone: 'good' | 'warn' | 'info'; text: string }[]; next: { progressions: string[]; kcal: number; protein: number; carbs: number; fat: number; recovery: string };
  waist?: { cm: number; date: DateKey } | null;
}
export function buildWeeklyReport(d: AppData, weekStart: DateKey): WeeklyReportData {
  const weekEnd = addDays(weekStart, 6); const days = range(weekStart, weekEnd); const pts = wpoints(d).filter(p => p.date <= weekEnd);
  const cur = currentWeight(pts, weekEnd); const cmp = weekCompare(pts, weekEnd, 3);
  const plannedDays = days.filter(x => planDayForDate(d, x)?.type === 'train' && x >= d.profile.startDate);
  const done = finishedSessions(d).filter(s => s.status === 'completed' && s.date >= weekStart && s.date <= weekEnd);
  const doneDays = new Set(done.map(s => s.date)).size;
  const nm = nutriMap(d); const doc = days.filter(x => { const v = nm.get(x); return v && (v.complete || v.kcal >= 0.75 * targetOn(d, x).kcal); });
  const kc = doc.map(x => dayTotals(d, x).kcal), pr = doc.map(x => dayTotals(d, x).protein);
  const sleep = d.checkins.filter(c => c.date >= weekStart && c.date <= weekEnd && c.sleepHours).map(c => c.sleepHours!);
  const prs = findPRs(d).filter(p => p.date >= weekStart && p.date <= weekEnd);
  const prCount = new Set(prs.map(p => p.exerciseId)).size;
  const t = targetOn(d, weekEnd); const ev = evaluate(d, weekEnd);
  const a: WeeklyReportData['assessment'] = [];
  if (cmp) {
    const r = weeklyTargetRange(cmp.curAvg, d.profile.gainPctMin, d.profile.gainPctMax);
    const kg = cmp.deltaKg; const tone = kg * 1 >= r.min && kg <= r.max ? 'good' : 'warn';
    a.push({ tone, text: tone === 'good' ? `Gewichtsentwicklung im Zielbereich (${fmt(r.min * 1000, 0)}–${fmt(r.max * 1000, 0)} g pro Woche).` : kg < r.min ? `Gewichtszunahme unter dem Zielbereich (${fmt(r.min * 1000, 0)}–${fmt(r.max * 1000, 0)} g).` : `Gewichtszunahme über dem Zielbereich (${fmt(r.min * 1000, 0)}–${fmt(r.max * 1000, 0)} g).` });
  } else a.push({ tone: 'info', text: 'Für einen Wochenvergleich fehlen noch Gewichtsdaten (mindestens 3 Messungen je Woche).' });
  a.push({ tone: ev.status === 'recommend' ? 'warn' : 'info', text: ev.status === 'recommend' ? ev.headline + '.' : ev.status === 'hold' ? 'Kalorien beibehalten.' : ev.headline + '.' });
  if (plannedDays.length) a.push({ tone: doneDays >= plannedDays.length ? 'good' : 'info', text: `${doneDays} von ${plannedDays.length} geplanten Trainings absolviert.` });
  if (prCount) a.push({ tone: 'good', text: `${prCount} ${prCount === 1 ? 'neue persönliche Bestleistung' : 'neue persönliche Bestleistungen'}.` });
  if (kc.length && pr.length) { const hit = doc.filter(x => dayTotals(d, x).protein >= targetOn(d, x).protein * 0.95).length; a.push({ tone: hit >= 5 ? 'good' : 'info', text: `Proteinziel an ${hit} von ${doc.length} dokumentierten Tagen erreicht.` }); }
  const nextMon = addDays(weekStart, 7); const prog: string[] = [];
  for (let i = 0; i < 7 && prog.length < 6; i++) { const date = addDays(nextMon, i); const pd = planDayForDate(d, date); if (!pd || pd.type !== 'train') continue;
    for (const it of planItems(d, pd.id, date)) { const r = progressionFor(d, it, date); if (r.kind === 'increase' || r.kind === 'ease') prog.push(`${it.ex.nameDe}: ${fmtLoad(r.weight)} kg`); } }
  const waist = [...d.measurements].filter(m => m.waist && m.date <= weekEnd).sort((x, y) => y.date.localeCompare(x.date))[0];
  return {
    weekStart, weekEnd, week: programWeek(d.profile.startDate, weekEnd), startWeight: d.profile.startWeightKg, currentWeight: cur?.kg ?? null, change: cur ? cur.kg - d.profile.startWeightKg : null,
    weekTrendKg: cmp?.deltaKg ?? null, sessionsDone: doneDays, sessionsPlanned: plannedDays.length, avgKcal: kc.length ? mean(kc) : null, avgProtein: pr.length ? mean(pr) : null, documentedDays: doc.length,
    avgSleep: sleep.length ? mean(sleep) : null, prs: prCount, assessment: a, waist: waist ? { cm: waist.waist!, date: waist.date } : null,
    next: { progressions: prog.length ? prog : ['Keine Steigerung nötig – Wiederholungen weiter verbessern.'], kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, recovery: `Schlafziel ${fmt(d.settings.sleepTargetH, 1)} h pro Nacht` },
  };
}
void weekdayOf; void windowAvg;
