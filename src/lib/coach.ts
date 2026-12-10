/**
 * Lokaler, deterministischer Coach. Jede Empfehlung nennt die Daten, auf denen sie beruht ("why").
 * Es werden keine Analysen erfunden: Fehlen Daten, sagt der Coach das ausdrücklich.
 */
import type { AppData } from '../data/appData';
import type { DateKey } from '../data/types';
import { addDays, diffDays, range, weekdayOf, weekStartOf } from './dates';
import { avgWeightNow, checkinOn, dayLogOn, dayTotals, evaluate, finishedSessions, lastSessionOverall, nutriMap, planDayForDate, planItems, progressionFor, targetOn, trainingWeekStatus, wpoints, waistSeries, activeSession } from './derive';
import { fmt, fmtLoad, mean } from './units';
import { currentWeight, weekCompare } from './trend';
import { blockDone, programDay, weekPlan, programWeek } from './periodization';
import { muscleLabel } from '../data/exercises';
import { findPRs } from './records';
import { readiness } from './muscles';
import { workSets } from './progression';

export type Tone = 'good' | 'warn' | 'info' | 'action';
export interface CoachItem { id: string; prio: number; tone: Tone; title: string; text: string; why: string[]; cta?: { label: string; to: string }; topic: 'training' | 'ernaehrung' | 'gewicht' | 'regeneration' | 'daten' }
export interface CoachCtx { today: DateKey; hour: number }

export function coachItems(d: AppData, ctx: CoachCtx): CoachItem[] {
  const { today, hour } = ctx; const items: CoachItem[] = []; const add = (i: CoachItem) => items.push(i);
  const pts = wpoints(d); const cw = currentWeight(pts, today); const tgt = targetOn(d, today); const tot = dayTotals(d, today);
  const ci = checkinOn(d, today); const hasWeightToday = d.weights.some(w => w.date === today);
  const pd = planDayForDate(d, today); const isTrain = pd?.type === 'train'; const doneToday = finishedSessions(d).some(s => s.date === today && s.status === 'completed');
  const act = activeSession(d);

  // 1) Gewicht / Check-in
  if (!hasWeightToday && !(ci?.skipped && hour >= 12)) add({ id: 'weigh', prio: hour < 11 ? 8 : 30, tone: 'action', topic: 'gewicht', title: 'Trage dein Morgengewicht ein', text: 'Am besten nach dem Toilettengang und vor dem Frühstück. Wenige Sekunden – und dein Trend bleibt verlässlich.', why: ['Heute ist noch kein Gewicht gespeichert.'], cta: { label: 'Gewicht eintragen', to: 'weight' } });
  else if (!ci || (ci.skipped && !ci.sleepHours)) if (hour < 14) add({ id: 'checkin', prio: 12, tone: 'action', topic: 'regeneration', title: 'Tages-Check-in durchführen', text: 'Schlaf, Erholung und Muskelkater in 30 Sekunden – daraus berechne ich deinen Erholungsstatus.', why: ['Der heutige Check-in fehlt.'], cta: { label: 'Check-in starten', to: 'checkin' } });

  // 2) Kalorienanpassung
  const pending = d.adjustments.find(a => a.status === 'pending');
  if (pending) add({ id: 'adjust', prio: 9, tone: 'action', topic: 'ernaehrung', title: pending.headline, text: pending.explanation[pending.explanation.length - 1], why: pending.explanation.slice(0, -1), cta: { label: 'Empfehlung ansehen', to: '/coach#kalorien' } });
  else { const ev = evaluate(d, today);
    if (ev.status === 'hold') add({ id: 'holdkcal', prio: 52, tone: 'good', topic: 'gewicht', title: 'Gewicht im Zielbereich – Kalorien beibehalten', text: ev.explanation[0], why: ev.explanation.slice(1), cta: { label: 'Details', to: '/coach#kalorien' } });
    else if (ev.status === 'insufficient' || ev.status === 'observe') add({ id: 'obs', prio: 58, tone: 'info', topic: 'gewicht', title: ev.headline, text: ev.explanation[0], why: ev.explanation.slice(1) }); }

  // 3) Training
  if (act) add({ id: 'resume', prio: 1, tone: 'action', topic: 'training', title: 'Dein Training läuft', text: `${act.dayName} – ${act.exercises.reduce((n, e) => n + e.sets.filter(s => s.done).length, 0)} Sätze erledigt.`, why: [], cta: { label: 'Fortsetzen', to: '/training/session' } });
  else if (isTrain && !doneToday && pd) {
    const its = planItems(d, pd.id, today); const ups = its.map(it => ({ it, r: progressionFor(d, it, today) })).filter(x => x.r.kind === 'increase' || x.r.kind === 'ease');
    const text = ups.length ? `Heute: ${pd.name}. ${ups.slice(0, 2).map(u => `Bei ${u.it.ex.nameDe} kannst du auf ${fmtLoad(u.r.weight)} kg erhöhen`).join(', ')}${ups.length > 2 ? ` (+${ups.length - 2} weitere)` : ''}.` : `Heute ist dein ${pd.name}-Training mit ${its.length} Übungen.`;
    add({ id: 'train', prio: hour >= 16 && hour < 21 ? 7 : 20, tone: 'action', topic: 'training', title: `Heute: ${pd.name}`, text, why: ups.map(u => `${u.it.ex.nameDe}: ${u.r.reason}`).slice(0, 4), cta: { label: 'Training starten', to: '/training' } });
  } else if (pd?.type === 'rest' || (!isTrain && !act)) {
    add({ id: 'rest', prio: 35, tone: 'info', topic: 'regeneration', title: 'Heute trainingsfrei', text: 'Denke trotzdem an deine Ernährung und dein Kreatin – Muskeln wachsen in der Erholung.', why: ['Laut Plan ist heute ein Regenerationstag.'] });
  }
  // verpasstes Training
  const missed = trainingWeekStatus(d, today).filter(x => x.missed && x.date >= d.profile.startDate);
  if (missed.length && !act && !doneToday) add({ id: 'missed', prio: 18, tone: 'info', topic: 'training', title: `${missed[missed.length - 1].planDay!.name} wurde noch nicht trainiert`, text: 'Kein Problem. Du kannst die Einheit auf heute verschieben oder einfach mit dem Plan weitermachen.', why: [`${missed.length} geplante Einheit(en) in dieser Woche offen.`], cta: { label: 'Training ansehen', to: '/training' } });

  // 4) Ernährung heute
  const rem = { kcal: tgt.kcal - tot.kcal, protein: tgt.protein - tot.protein, carbs: tgt.carbs - tot.carbs, fat: tgt.fat - tot.fat };
  if (rem.kcal > 150 && hour >= 14) add({ id: 'remaining', prio: hour >= 20 ? 11 : 26, tone: 'action', topic: 'ernaehrung', title: `Dir fehlen heute noch ${fmt(rem.kcal)} kcal`, text: `Dir fehlen heute noch ${fmt(rem.kcal)} kcal, ${fmt(Math.max(0, rem.protein))} g Protein, ${fmt(Math.max(0, rem.carbs))} g Kohlenhydrate und ${fmt(Math.max(0, rem.fat))} g Fett.`, why: [`Ziel ${fmt(tgt.kcal)} kcal, bisher ${fmt(tot.kcal)} kcal erfasst.`], cta: { label: 'Mahlzeit hinzufügen', to: '/ernaehrung' } });
  else if (rem.protein > 20 && hour >= 16) add({ id: 'protein', prio: 28, tone: 'action', topic: 'ernaehrung', title: `Noch ${fmt(rem.protein)} g Protein`, text: 'Ein Skyr, Quark oder Shake schließt die Lücke schnell.', why: [`Ziel ${fmt(tgt.protein)} g, bisher ${fmt(tot.protein)} g.`], cta: { label: 'Vorschläge ansehen', to: '/ernaehrung' } });
  // Wochen-Protein
  const last7 = range(addDays(today, -6), today); const nm = nutriMap(d);
  const docd = last7.filter(x => (nm.get(x)?.kcal ?? 0) > 0 && x < today || x === today && tot.kcal > 0);
  if (docd.length >= 3) { const hit = docd.filter(x => dayTotals(d, x).protein >= targetOn(d, x).protein * 0.95).length; add({ id: 'proteinweek', prio: 60, tone: hit >= docd.length - 1 ? 'good' : 'info', topic: 'ernaehrung', title: `Proteinziel an ${hit} von ${docd.length} Tagen erreicht`, text: hit >= docd.length - 1 ? 'Sehr konstant – weiter so.' : 'Plane eine feste Proteinquelle pro Mahlzeit ein, das erleichtert die Konstanz.', why: ['Basis: Tage der letzten 7 mit Ernährungseinträgen, Ziel ±5 %.'] }); }
  if (hour >= 20 && !dayLogOn(d, today)?.creatine) add({ id: 'creatine', prio: 40, tone: 'info', topic: 'ernaehrung', title: 'Kreatin noch nicht genommen', text: `${fmt(d.settings.creatineDoseG)} g täglich, egal ob Trainings- oder Ruhetag.`, why: ['Heute ist keine Einnahme eingetragen.'], cta: { label: 'Als genommen markieren', to: 'creatine' } });

  // 5) Regeneration & Leistung
  const sleep7 = d.checkins.filter(c => c.date >= addDays(today, -6) && c.sleepHours).map(c => c.sleepHours!);
  const avgSleep = sleep7.length >= 3 ? mean(sleep7) : null;
  const fin = finishedSessions(d).sort((a, b) => a.startedAt - b.startedAt);
  const drops: string[] = [];
  const lastS = fin[fin.length - 1];
  if (lastS) for (const ex of lastS.exercises) {
    if (ex.skipped) continue; const prev = [...fin].reverse().find(s => s.id !== lastS.id && s.exercises.some(e => e.exerciseId === ex.exerciseId && e.machineKey === ex.machineKey && workSets(e.sets).length));
    if (!prev) continue; const pe = prev.exercises.find(e => e.exerciseId === ex.exerciseId && e.machineKey === ex.machineKey)!;
    const vol = (xs: typeof ex.sets) => workSets(xs).reduce((s, x) => s + x.weight * x.reps, 0) / Math.max(1, workSets(xs).length);
    if (vol(ex.sets) < vol(pe.sets) * 0.93 && workSets(ex.sets).length >= 1 && ex.repMin === pe.repMin) drops.push(ex.nameDe);
  }
  if (drops.length >= 3 || (drops.length >= 2 && avgSleep !== null && avgSleep < 6.5)) add({ id: 'drop', prio: 22, tone: 'warn', topic: 'regeneration', title: `Bei ${drops.length} Übungen hast du an Leistung verloren${avgSleep !== null && avgSleep < 7 ? ' und zuletzt wenig geschlafen' : ''}`, text: 'Prüfe deine Regeneration: Schlaf, Kalorien und Stress. Halte die Gewichte, bis sich die Leistung wieder stabilisiert.', why: [`Leistungsabfall: ${drops.join(', ')}.`, avgSleep !== null ? `Ø Schlaf (7 Tage): ${fmt(avgSleep, 1)} h bei einem Ziel von ${fmt(d.settings.sleepTargetH, 1)} h.` : 'Zu wenige Schlafdaten für eine Aussage.'] });
  else if (avgSleep !== null && avgSleep < d.settings.sleepTargetH - 1) add({ id: 'sleep', prio: 45, tone: 'warn', topic: 'regeneration', title: `Dein Schlaf liegt im Schnitt bei ${fmt(avgSleep, 1)} h`, text: `Dein Ziel sind ${fmt(d.settings.sleepTargetH, 1)} h. Schlafmangel bremst Muskelaufbau und Kraftzuwachs spürbar.`, why: [`Basis: ${sleep7.length} Nächte der letzten 7 Tage.`] });
  const rd = readiness(ci); if (rd && rd.score < 45) add({ id: 'readiness', prio: 14, tone: 'warn', topic: 'regeneration', title: 'Heute wenig erholt', text: 'Starte mit dem Aufwärmen und entscheide nach den ersten Sätzen. Halte lieber das Gewicht, statt zu steigern.', why: rd.factors });
  if (ci?.pain) add({ id: 'pain', prio: 13, tone: 'warn', topic: 'regeneration', title: 'Du hast Beschwerden gemeldet', text: `${ci.painNote ? `„${ci.painNote}“ – ` : ''}Heute gibt es keine Gewichtssteigerungen. Bleibe im schmerzfreien Bereich; bei anhaltenden Schmerzen ärztlich abklären.`, why: ['Check-in: Schmerzen/Beschwerden angegeben.'] });

  // 6) Stagnation / Fortschritt je Übung
  const stag: string[] = []; const prog: string[] = [];
  const seen = new Set<string>();
  for (const pe of d.planExercises) { if (seen.has(pe.exerciseId + pe.repMin + pe.repMax)) continue; seen.add(pe.exerciseId + pe.repMin + pe.repMax); const ex = d.exercises.find(e => e.id === pe.exerciseId); if (!ex) continue;
    const r = progressionFor(d, { pe, ex, sets: pe.sets }, today); if (r.flags.stagnation) stag.push(ex.nameDe); }
  const prs = findPRs(d).filter(p => p.date >= addDays(today, -14)); for (const p of prs) if (!prog.includes(p.nameDe)) prog.push(p.nameDe);
  if (stag.length) { const adh = adherence14(d, today); const causes: string[] = [];
    if (adh !== null && adh < 0.92) causes.push(`Kalorien: im Schnitt nur ${fmt(adh * 100, 0)} % deines Ziels.`);
    if (avgSleep !== null && avgSleep < 7) causes.push(`Schlaf: Ø ${fmt(avgSleep, 1)} h.`);
    const cmp = weekCompare(pts, today, 3); if (cmp && cmp.deltaKg < 0.1) causes.push('Gewicht: kaum Zunahme – wenig Energieüberschuss für Kraftzuwachs.');
    if (!causes.length) causes.push('Mögliche Ursachen: zu wenig/zu viel Volumen, unsaubere Technik, zu kurze Pausen oder ein Deload-Bedarf.');
    add({ id: 'stag', prio: 42, tone: 'info', topic: 'training', title: `${stag.slice(0, 2).join(' und ')} stagniert seit mehreren Einheiten`, text: prog.length ? `${prog[0]} macht dagegen Fortschritte. Prüfe die Ursachen für die stagnierenden Übungen.` : 'Prüfe die möglichen Ursachen.', why: causes }); }
  if (prs.length) add({ id: 'prs', prio: 65, tone: 'good', topic: 'training', title: `${new Set(prs.map(p => p.exerciseId)).size} neue Bestleistung(en) in 14 Tagen`, text: `Zuletzt: ${prs[prs.length - 1].nameDe}. Du wirst stärker.`, why: ['Vergleich der geschätzten 1RM-Werte (Epley) je Übung und Gerät.'] });
  // Block 1 Ende
  if (blockDone(d.profile.startDate, today) && programDay(d.profile.startDate, today) <= 98) add({ id: 'block', prio: 17, tone: 'action', topic: 'training', title: '12 Wochen geschafft – Zeit für die Auswertung', text: 'Sieh dir deine Entwicklung an und starte den nächsten Block.', why: ['Block 1 (84 Tage) ist abgeschlossen.'], cta: { label: 'Zur Auswertung', to: '/coach#block' } });

  // 7) Messungen
  const lastWaist = waistSeries(d).pop();
  if (weekdayOf(today) >= 6 || weekdayOf(today) === 7) { if (!lastWaist || diffDays(today, lastWaist.date) >= 7) add({ id: 'waist', prio: 55, tone: 'info', topic: 'daten', title: 'Bauchumfang messen', text: 'Einmal pro Woche, morgens nüchtern auf Nabelhöhe – er zeigt, ob die Zunahme eher Muskel oder Fett ist.', why: [lastWaist ? `Letzte Messung vor ${diffDays(today, lastWaist.date)} Tagen.` : 'Noch keine Bauchumfang-Messung.'], cta: { label: 'Messung eintragen', to: '/fortschritt#koerper' } }); }
  const lastM = [...d.measurements].sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!lastM || diffDays(today, lastM.date) >= 28) add({ id: 'measure', prio: 68, tone: 'info', topic: 'daten', title: 'Körpermaße aktualisieren', text: 'Alle vier Wochen: Brust, Arme, Oberschenkel, Waden – so siehst du Muskelzuwachs unabhängig vom Gewicht.', why: [lastM ? `Letzte Messung vor ${diffDays(today, lastM.date)} Tagen.` : 'Noch keine Messung gespeichert.'], cta: { label: 'Messen', to: '/fortschritt#koerper' } });
  // Backup
  const lb = d.settings.lastBackupAt; if (fin.length + d.weights.length > 20 && (!lb || Date.now() - lb > 21 * 86400000)) add({ id: 'backup', prio: 80, tone: 'info', topic: 'daten', title: 'Sicherung erstellen', text: 'Deine Daten liegen nur auf diesem Gerät. Eine Sicherungsdatei schützt sie vor Verlust.', why: [lb ? 'Letzte Sicherung ist älter als drei Wochen.' : 'Es wurde noch keine Sicherung erstellt.'], cta: { label: 'Sicherung öffnen', to: '/einstellungen#daten' } });
  void checkinOn; void lastSessionOverall; void weekStartOf; void weekPlan; void programWeek; void muscleLabel; void avgWeightNow; void cw;
  return items.sort((a, b) => a.prio - b.prio);
}
export function adherence14(d: AppData, today: DateKey): number | null {
  const nm = nutriMap(d); let e = 0, t = 0, n = 0;
  for (const x of range(addDays(today, -13), addDays(today, -1))) { const v = nm.get(x); if (v && (v.complete || v.kcal >= 0.75 * targetOn(d, x).kcal)) { e += v.kcal; t += targetOn(d, x).kcal; n++; } }
  return n >= 4 ? e / t : null;
}
