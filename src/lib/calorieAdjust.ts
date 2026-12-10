/**
 * Wöchentliche Kalorienauswertung (rein deterministisch, nachvollziehbar).
 * Grundsätze: nie auf Basis einer Einzelmessung; Vergleich 7 Tage vs. 7 Tage davor; Ausreißer werden ausgeschlossen;
 * Wasser-/Kohlenhydrat-/Kreatin-Effekte werden als Störgrößen erkannt; nach einer Änderung 14 Tage beobachten.
 */
import type { AdjustRules, DateKey, Phase, TargetEntry } from '../data/types';
import { addDays, diffDays, fmtDateFull, range } from './dates';
import { fmt, fmtSigned } from './units';
import { WPoint, detectOutliers, inWindow, regressionSlope, weekCompare, windowAvg } from './trend';
import { targetFor } from './nutrition';

export const DEFAULT_RULES: AdjustRules = {
  minObservationDays: 14, minWeighInsPerWeek: 5, minDocumentedDaysOf14: 10, minAdherence: 0.92, cooldownDays: 14,
  lossKcal: 200, veryLowKcal: 150, lowKcal: 100, highReduceKcalMin: 150, highReduceKcalMax: 200,
  veryLowPct: 0.15, lowPct: 0.25, highPct: 0.5, tooFastPct: 0.7, outlierKg: 1.5,
};

export interface DayNutri { date: DateKey; kcal: number; carbs: number; salt: number; entries: number; complete: boolean }
export interface EvalInput {
  today: DateKey; phase: Phase; weights: WPoint[]; days: Map<DateKey, DayNutri>; targets: TargetEntry[];
  rules: AdjustRules; gainPctMin: number; gainPctMax: number;
  lastChangeDate?: DateKey; firstCreatineDate?: DateKey; waist?: { date: DateKey; cm: number }[];
}
export type Band = 'loss' | 'veryLow' | 'low' | 'ok' | 'high' | 'tooFast';
export interface EvalResult {
  status: 'insufficient' | 'observe' | 'hold' | 'recommend';
  band?: Band; deltaKcal?: number; optional?: boolean;
  headline: string; explanation: string[]; blockers: string[];
  metrics: { ratePctWeek: number | null; rateKgWeek: number | null; regressionPctWeek: number | null; adherence: number | null; documentedDays: number; curN: number; prevN: number; targetKcal: number | null; excludedOutliers: number };
}

export function classifyBulk(pct: number, r: AdjustRules, min: number, max: number): Band {
  const p = Math.round(pct * 100) / 100;
  if (p < 0) return 'loss'; if (p < r.veryLowPct) return 'veryLow'; if (p < min) return 'low';
  if (p <= max) return 'ok'; if (p <= r.tooFastPct) return 'high'; return 'tooFast';
}
const g = (kg: number) => `${fmt(Math.abs(kg) * 1000, 0)} g`;

export function evaluateCalories(inp: EvalInput): EvalResult {
  const { today, rules } = inp;
  const metrics: EvalResult['metrics'] = { ratePctWeek: null, rateKgWeek: null, regressionPctWeek: null, adherence: null, documentedDays: 0, curN: 0, prevN: 0, targetKcal: targetFor(inp.targets, today)?.kcal ?? null, excludedOutliers: 0 };
  const res = (status: EvalResult['status'], headline: string, explanation: string[], extra: Partial<EvalResult> = {}): EvalResult => ({ status, headline, explanation, blockers: [], metrics, ...extra });
  const raw = [...inp.weights].filter(p => p.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  const target = targetFor(inp.targets, today);
  if (!target) return res('insufficient', 'Kein Kalorienziel hinterlegt', ['Lege zuerst ein Kalorienziel fest.'], { blockers: ['no-target'] });
  if (raw.length === 0) return res('insufficient', 'Noch keine Gewichtsdaten', ['Sobald du dich wiegst, beginnt die Beobachtungsphase.'], { blockers: ['no-data'] });

  // 1) Beobachtungszeit zu Beginn
  const observed = diffDays(today, raw[0].date) + 1;
  if (observed < rules.minObservationDays) {
    const left = rules.minObservationDays - observed;
    return res('insufficient', 'Beobachtungsphase läuft', [`Für eine aussagekräftige Auswertung beobachten wir mindestens ${rules.minObservationDays} Tage. Es sind erst ${observed} Tage – noch ${left} Tage.`, 'Einzelne Messwerte sagen wenig aus: Wasser, Salz, Kohlenhydrate und Verdauung verändern das Körpergewicht um mehrere hundert Gramm.'], { blockers: ['observation'] });
  }
  // 2) Wartezeit nach Änderung
  if (inp.lastChangeDate) {
    const since = diffDays(today, inp.lastChangeDate);
    if (since < rules.cooldownDays) return res('observe', 'Nach der letzten Anpassung wird beobachtet', [`Dein Ziel wurde am ${fmtDateFull(inp.lastChangeDate)} geändert. Der Körper braucht ${rules.cooldownDays} Tage, bis sich das neue Niveau im Gewicht zeigt – noch ${rules.cooldownDays - since} Tage.`], { blockers: ['cooldown'] });
  }
  // 3) Messdichte je Vergleichswoche
  const curRaw = inWindow(raw, today, 7); const prevRaw = inWindow(raw, addDays(today, -7), 7);
  metrics.curN = curRaw.length; metrics.prevN = prevRaw.length;
  if (curRaw.length < rules.minWeighInsPerWeek || prevRaw.length < rules.minWeighInsPerWeek) {
    return res('insufficient', 'Zu wenige Gewichtsmessungen', [`Für den Wochenvergleich brauche ich mindestens ${rules.minWeighInsPerWeek} Messungen pro Woche. Letzte Woche: ${curRaw.length}, Vorwoche: ${prevRaw.length}. Wiege dich möglichst jeden Morgen.`], { blockers: ['weighins'] });
  }
  // 4) Ernährungsdokumentation
  const last14 = range(addDays(today, -13), today);
  const documented = last14.filter(d => { const x = inp.days.get(d); if (!x) return false; const t = targetFor(inp.targets, d)?.kcal ?? target.kcal; return x.complete || x.kcal >= 0.75 * t; });
  metrics.documentedDays = documented.length;
  if (documented.length < rules.minDocumentedDaysOf14) {
    return res('insufficient', 'Ernährung zu unvollständig dokumentiert', [`In den letzten 14 Tagen sind nur ${documented.length} Tage vollständig dokumentiert (nötig: ${rules.minDocumentedDaysOf14}). Ohne verlässliche Aufnahmedaten kann ich nicht sagen, ob das Gewicht an den Kalorien oder an fehlenden Einträgen liegt.`, 'Tipp: Markiere einen Tag im Ernährungstagebuch als „vollständig“, wenn du bewusst wenig gegessen hast.'], { blockers: ['nutrition'] });
  }
  const eaten = documented.reduce((s, d) => s + inp.days.get(d)!.kcal, 0);
  const tgt = documented.reduce((s, d) => s + (targetFor(inp.targets, d)?.kcal ?? target.kcal), 0);
  const adherence = eaten / tgt; metrics.adherence = adherence;

  // 5) Ausreißer & Raten
  const outliers = detectOutliers(raw, rules.outlierKg); metrics.excludedOutliers = [...outliers].filter(d => d >= addDays(today, -13)).length;
  const clean = raw.filter(p => !outliers.has(p.date));
  const cmp = weekCompare(clean, today, 3);
  if (!cmp) return res('insufficient', 'Zu wenige belastbare Messwerte', ['Nach dem Ausschluss auffälliger Einzelmessungen bleiben zu wenige Daten für den Wochenvergleich.'], { blockers: ['weighins'] });
  const pct = cmp.deltaPct; metrics.ratePctWeek = pct; metrics.rateKgWeek = cmp.deltaKg;
  const reg = regressionSlope(clean, today, 14, 8); const regPct = reg ? (reg.perWeek / cmp.curAvg) * 100 : null; metrics.regressionPctWeek = regPct;

  const gainRange = { min: (cmp.curAvg * inp.gainPctMin) / 100, max: (cmp.curAvg * inp.gainPctMax) / 100 };
  const phase = inp.phase;
  const pctMin = phase === 'bulk' ? inp.gainPctMin : phase === 'maintain' ? -0.1 : -0.75;
  const pctMax = phase === 'bulk' ? inp.gainPctMax : phase === 'maintain' ? 0.1 : -0.25;
  const rangeTxt = phase === 'bulk' ? `${g(gainRange.min)}–${g(gainRange.max)}` : `${fmt(pctMin, 2)} bis ${fmt(pctMax, 2)} % pro Woche`;
  const trendTxt = `Dein Ø-Gewicht der letzten 7 Tage liegt bei ${fmt(cmp.curAvg, 1)} kg, in der Woche davor bei ${fmt(cmp.prevAvg, 1)} kg (${fmtSigned(cmp.deltaKg * 1000, 0)} g, ${fmtSigned(pct, 2)} % pro Woche). Zielbereich: ${rangeTxt}.`;
  const base: string[] = [trendTxt];
  if (metrics.excludedOutliers) base.push(`${metrics.excludedOutliers} auffällige Einzelmessung(en) wurden nicht berücksichtigt.`);

  // 6) Widersprüchliche Daten
  if (regPct !== null && Math.abs(regPct - pct) > 0.3) {
    return res('observe', 'Daten widersprechen sich – weiter beobachten', [...base, `Der 14-Tage-Trend (${fmtSigned(regPct, 2)} % pro Woche) passt nicht zum Wochenvergleich. Ich warte ein paar Tage, bevor ich etwas empfehle.`], { blockers: ['contradiction'] });
  }
  // 7) Störgrößen
  const confounders: string[] = [];
  const carbsCur = range14(inp, addDays(today, -6), today, 'carbs'), carbsPrev = range14(inp, addDays(today, -13), addDays(today, -7), 'carbs');
  if (carbsCur && carbsPrev && Math.abs(carbsCur - carbsPrev) / carbsPrev > 0.3) confounders.push(`Deine Kohlenhydratzufuhr hat sich zwischen den Wochen um mehr als 30 % verändert (${fmt(carbsPrev, 0)} → ${fmt(carbsCur, 0)} g). Das bindet Wasser und verfälscht den Wochenvergleich.`);
  const saltCur = range14(inp, addDays(today, -6), today, 'salt'), saltPrev = range14(inp, addDays(today, -13), addDays(today, -7), 'salt');
  if (saltCur && saltPrev && saltPrev > 0.5 && Math.abs(saltCur - saltPrev) / saltPrev > 0.5) confounders.push('Deine Salzzufuhr hat sich deutlich verändert (Wassereinlagerung möglich).');
  const creatineRecent = inp.firstCreatineDate && diffDays(today, inp.firstCreatineDate) <= 28 && diffDays(today, inp.firstCreatineDate) >= 0;
  if (confounders.length) return res('observe', 'Störgrößen erkannt – noch keine Anpassung', [...base, ...confounders, 'Ich werte erneut aus, sobald sich die Zufuhr stabilisiert hat.'], { blockers: ['confounder'] });

  const bandBulk = classifyBulk(pct, rules, inp.gainPctMin, inp.gainPctMax);
  const adhTxt = `Du hast dein Kalorienziel im Schnitt zu ${fmt(adherence * 100, 0)} % erreicht (${documented.length} dokumentierte Tage).`;
  const mk = (delta: number, band: Band, why: string, optional = false): EvalResult => {
    const to = target.kcal + delta;
    return res('recommend', `${delta > 0 ? 'Erhöhung' : 'Senkung'} um ${Math.abs(delta)} kcal ${optional ? 'möglich' : 'empfohlen'}`, [...base, adhTxt, `${why} Deshalb empfehle ich ${optional ? 'eventuell ' : ''}eine ${delta > 0 ? 'Erhöhung' : 'Senkung'} von ${fmt(target.kcal)} auf ${fmt(to)} kcal.`], { band, deltaKcal: delta, optional });
  };
  const hold = (band: Band, why: string) => res('hold', 'Kalorien beibehalten', [...base, adhTxt, why], { band });

  if (phase !== 'bulk') {
    const below = pct < pctMin - 0.1, above = pct > pctMax + 0.1;
    if (!below && !above) return hold('ok', 'Dein Gewichtsverlauf passt zur gewählten Phase.');
    const label = phase === 'cut' ? (below ? 'Du nimmst schneller ab als geplant' : 'Du nimmst langsamer ab als geplant') : (below ? 'Dein Gewicht sinkt' : 'Dein Gewicht steigt');
    if (below) { if (adherence < rules.minAdherence) return hold('low', `${label}, aber dein Ziel wurde nur teilweise erreicht – zuerst das Ziel einhalten.`); return mk(150, 'low', `${label}.`); }
    if (adherence > 1.08) return hold('high', `${label}, aber du lagst über deinem Ziel – zuerst wieder auf das Ziel zurück.`);
    return mk(-150, 'high', `${label}.`);
  }

  switch (bandBulk) {
    case 'ok': return hold('ok', 'Dein Gewicht entwickelt sich im Zielbereich. Behalte deine Kalorien bei.');
    case 'high': {
      let extra = '';
      if (inp.waist && inp.waist.length >= 2) { const w = [...inp.waist].sort((a, b) => a.date.localeCompare(b.date)); const d = w[w.length - 1].cm - w[0].cm; extra = ` Bauchumfang zuletzt: ${fmtSigned(d, 1)} cm seit ${fmtDateFull(w[0].date)}.`; }
      return hold('high', `Die Zunahme liegt leicht über dem Zielbereich. Keine Änderung – beobachte Bauchumfang und den nächsten Wochenvergleich.${extra}`);
    }
    case 'tooFast': {
      if (creatineRecent) return res('observe', 'Kreatin-Effekt möglich – noch nicht senken', [...base, 'Du hast in den letzten 4 Wochen mit Kreatin begonnen. Kreatin bindet 0,5–2 kg Wasser in der Muskulatur; das ist keine Fettzunahme. Ich werte nach Abschluss dieser Anlaufphase erneut aus.'], { band: 'tooFast', blockers: ['creatine'] });
      if (regPct === null || regPct <= inp.gainPctMax + 0.2) return res('observe', 'Zunahme hoch – Trend noch nicht gesichert', [...base, 'Der 14-Tage-Trend bestätigt die hohe Zunahme noch nicht. Ich beobachte weiter.'], { band: 'tooFast', blockers: ['not-persistent'] });
      if (adherence > 1.08) return hold('tooFast', `Du lagst über deinem Kalorienziel (${fmt(adherence * 100, 0)} %). Kehre zuerst zum Ziel zurück, bevor es gesenkt wird.`);
      const d = pct > 0.9 ? rules.highReduceKcalMax : rules.highReduceKcalMin;
      return mk(-d, 'tooFast', `Die Zunahme liegt über ${fmt(rules.tooFastPct, 1)} % pro Woche und der Trend hält an – das Risiko für unnötige Fettzunahme steigt.`);
    }
    case 'loss': case 'veryLow': case 'low': {
      if (adherence < rules.minAdherence) return hold(bandBulk, `Die Zunahme ist niedrig, aber du hast dein Kalorienziel nur zu ${fmt(adherence * 100, 0)} % erreicht. Erhöhe zuerst die tatsächliche Aufnahme auf dein aktuelles Ziel – eine höhere Zahl auf dem Papier würde nichts ändern.`);
      if (bandBulk === 'loss') return mk(rules.lossKcal, 'loss', 'Dein Gewicht sinkt trotz ausreichender Kalorienaufnahme.');
      if (bandBulk === 'veryLow') return mk(rules.veryLowKcal, 'veryLow', `Die Zunahme liegt unter ${fmt(rules.veryLowPct, 2)} % pro Woche.`);
      return mk(rules.lowKcal, 'low', `Die Zunahme liegt knapp unter dem Zielbereich.`, true);
    }
  }
}
function range14(inp: EvalInput, from: DateKey, to: DateKey, key: 'carbs' | 'salt'): number | null {
  const v = range(from, to).map(d => inp.days.get(d)).filter((x): x is DayNutri => !!x && x.entries > 0 && x.kcal > 0).map(x => x[key]);
  return v.length >= 3 ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
