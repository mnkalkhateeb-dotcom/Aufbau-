import { ReactNode, useState } from 'react';
import { Bell, Cloud, Database, Download, FileJson, FileSpreadsheet, FileText, Palette, Salad, Shield, Upload, User, Dumbbell, Target, Trash2, CalendarPlus, Check, Info, X } from 'lucide-react';
import { useApp } from '../hooks/useData';
import { Card, Confirm, Field, NumField, PageHead, Pill, Seg, Sheet, Switch, TextField, useToast } from '../ui/kit';
import { db } from '../data/db';
import { importBackup, setTargets, targetsForKcal, wipeAll, maybeUpdateAutoMacros } from '../data/services';
import { backupBlob, csvFiles, pdfReport, saveFile, zip } from '../lib/exporters';
import { buildIcs } from '../lib/ics';
import { notifSupport, showNotification } from '../lib/reminders';
import { computeMacros, kcalFromMacros, bmr, profileAge } from '../lib/nutrition';
import { avgWeightNow, targetOn } from '../lib/derive';
import { fmt } from '../lib/units';
import { DEFAULT_RULES } from '../lib/calorieAdjust';
import type { AdjustRules, Profile, ReminderCfg, Settings } from '../data/types';
import { phaseLabel } from '../lib/goals';
import { unlockAudio, beep } from '../lib/audio';

const saveP = (p: Partial<Profile>) => db.profile.update('me', p);
const saveS = (p: Partial<Settings>) => db.settings.update('settings', p);
const Section = ({ icon, title, children, hint }: { icon: ReactNode; title: string; children: ReactNode; hint?: string }) => <section className="stack"><div className="sec-h"><span className="ico">{icon}</span><div><div className="h3">{title}</div>{hint && <div className="tiny muted">{hint}</div>}</div></div><Card className="stack">{children}</Card></section>;
const Row = ({ title, sub, right }: { title: string; sub?: string; right: ReactNode }) => <div className="spread"><div className="grow"><div style={{ fontWeight: 600 }}>{title}</div>{sub && <div className="tiny muted">{sub}</div>}</div>{right}</div>;

export function Einstellungen() {
  const { data: d, today } = useApp(); const toast = useToast(); const p = d.profile; const s = d.settings;
  const age = profileAge(p, today); const w = avgWeightNow(d, today); const base = bmr({ sex: p.sex, weightKg: w, heightCm: p.heightCm, age });
  return <div className="page">
    <PageHead eyebrow="Profil & App" title="Einstellungen" />

    <Section icon={<User />} title="Profil" hint={`${age} Jahre · Grundumsatz ${fmt(base)} kcal (Mifflin-St Jeor)`}>
      <TextField label="Name (optional)" value={p.name} onChange={v => saveP({ name: v })} />
      <Field label="Geburtsdatum" hint="Das Alter wird daraus automatisch berechnet."><input className="input" type="date" max={today} value={p.birthDate ?? ''} onChange={e => saveP({ birthDate: e.target.value || undefined })} /></Field>
      {!p.birthDate && <NumField label="Alter (ohne Geburtsdatum)" value={p.ageFallback} onChange={v => v && saveP({ ageFallback: v })} min={14} max={90} unit="Jahre" />}
      <Field label="Geschlecht (Grundumsatz)"><Seg value={p.sex} onChange={v => saveP({ sex: v })} options={[{ v: 'male', label: 'Männlich' }, { v: 'female', label: 'Weiblich' }]} /></Field>
      <div className="grid2"><NumField label="Größe (cm)" value={p.heightCm} onChange={v => v && saveP({ heightCm: v })} min={120} max={230} unit="cm" /><NumField label="Startgewicht (kg)" value={p.startWeightKg} onChange={v => v && saveP({ startWeightKg: v })} step={0.1} decimals={1} min={30} max={250} unit="kg" /></div>
      <Field label="Start der Aufbauphase"><input className="input" type="date" value={p.startDate} onChange={e => e.target.value && saveP({ startDate: e.target.value })} /></Field>
      <div className="grid2"><NumField label="Körperfett von (%)" value={p.bodyFatMin ?? null} onChange={v => saveP({ bodyFatMin: v ?? undefined })} step={0.5} decimals={1} max={60} /><NumField label="bis (%)" value={p.bodyFatMax ?? null} onChange={v => saveP({ bodyFatMax: v ?? undefined })} step={0.5} decimals={1} max={60} /></div>
      <Field label="Trainingserfahrung"><Seg value={p.level} onChange={v => saveP({ level: v })} options={[{ v: 'beginner', label: 'Anfänger' }, { v: 'intermediate', label: 'Fortgeschr.' }, { v: 'advanced', label: 'Erfahren' }]} /></Field>
      <div className="grid2"><NumField label="Trainingstage/Woche" value={p.trainingDaysPerWeek} onChange={v => v && saveP({ trainingDaysPerWeek: v })} min={1} max={7} /><NumField label="Max. Dauer" value={p.maxSessionMinutes} onChange={v => v && saveP({ maxSessionMinutes: v })} step={5} min={20} max={240} unit="Min." /></div>
      <TextField label="Studio" value={p.gym} onChange={v => saveP({ gym: v })} /><TextField multiline label="Verletzungen / Einschränkungen" value={p.injuries} onChange={v => saveP({ injuries: v })} placeholder="Keine angegeben" />
    </Section>

    <Section icon={<Target />} title="Ziele" hint="Zielgewichte, Phase und Zunahme-Tempo">
      <TextField multiline label="Hauptziel" value={p.goalText} onChange={v => saveP({ goalText: v })} />
      <div className="grid3"><NumField label="Ziel 1 (kg)" value={p.goalWeights.first} onChange={v => v && saveP({ goalWeights: { ...p.goalWeights, first: v } })} step={0.5} decimals={1} unit="kg" /><NumField label="Ziel 2 (kg)" value={p.goalWeights.second} onChange={v => v && saveP({ goalWeights: { ...p.goalWeights, second: v } })} step={0.5} decimals={1} unit="kg" /><NumField label="Langfr. (kg)" value={p.goalWeights.longTerm ?? null} onChange={v => saveP({ goalWeights: { ...p.goalWeights, longTerm: v ?? undefined } })} step={0.5} decimals={1} unit="kg" /></div>
      <Field label="Phase"><Seg value={p.phase} onChange={v => saveP({ phase: v })} options={(['bulk', 'maintain', 'cut'] as const).map(v => ({ v, label: phaseLabel[v].split(' ')[0] }))} /></Field>
      <div className="grid2"><NumField label="Zunahme min. (%/Woche)" value={p.gainPctMin} onChange={v => v !== null && saveP({ gainPctMin: v })} step={0.05} decimals={2} max={2} /><NumField label="max. (%/Woche)" value={p.gainPctMax} onChange={v => v !== null && saveP({ gainPctMax: v })} step={0.05} decimals={2} max={2} /></div>
      <p className="tiny faint">Bei {fmt(w, 1)} kg entspricht das {fmt(w * p.gainPctMin * 10, 0)}–{fmt(w * p.gainPctMax * 10, 0)} g pro Woche.</p>
    </Section>

    <Section icon={<Salad />} title="Kalorien & Makros" hint={`Aktuell ${fmt(targetOn(d, today).kcal)} kcal`}><Macros /></Section>

    <Section icon={<Dumbbell />} title="Training & Alltag">
      <Row title="12-Wochen-Einstieg (Periodisierung)" sub="Satzzahlen und RIR steigen schrittweise. Aus: Plan läuft sofort voll." right={<Switch on={s.periodization} onChange={v => saveS({ periodization: v })} label="Periodisierung" />} />
      <Row title="Pausen-Ton" right={<Switch on={s.restSound} onChange={v => { saveS({ restSound: v }); if (v) { unlockAudio(); beep(1); } }} label="Ton" />} />
      <Row title="Vibration" sub="iPhone-Safari unterstützt keine Web-Vibration – Ton und Anzeige bleiben." right={<Switch on={s.restVibrate} onChange={v => saveS({ restVibrate: v })} label="Vibration" />} />
      <Row title="Bildschirm im Training anlassen" right={<Switch on={s.keepAwake} onChange={v => saveS({ keepAwake: v })} label="Display an" />} />
      <div className="grid2"><NumField label="Wasserziel" value={s.waterTargetMl} onChange={v => v && saveS({ waterTargetMl: v })} step={250} min={500} max={8000} unit="ml" /><NumField label="Schlafziel" value={s.sleepTargetH} onChange={v => v && saveS({ sleepTargetH: v })} step={0.5} decimals={1} min={4} max={12} unit="h" /></div>
      <NumField label="Kreatin-Dosis" value={s.creatineDoseG} onChange={v => v && saveS({ creatineDoseG: v })} step={1} min={1} max={20} unit="g" />
    </Section>

    <Section icon={<Bell />} title="Erinnerungen" hint="Zeitzone Europe/Vienna"><Reminders /></Section>

    <Section icon={<Palette />} title="Darstellung">
      <Field label="Farbschema"><Seg value={s.theme} onChange={v => saveS({ theme: v })} options={[{ v: 'dark', label: 'Dunkel' }, { v: 'light', label: 'Hell' }, { v: 'system', label: 'System' }]} /></Field>
      <Row title="Bewegung reduzieren" sub="Weniger Animationen" right={<Switch on={s.reducedMotion} onChange={v => saveS({ reducedMotion: v })} label="Bewegung reduzieren" />} />
    </Section>

    <Section icon={<Shield />} title="Datenschutz" hint="Alle Daten bleiben lokal auf deinem Gerät.">
      <Row title="Open Food Facts erlauben" sub="Nur für Barcode- und Online-Suche. Gesendet wird ausschließlich der Suchbegriff bzw. die Barcode-Nummer an openfoodfacts.org – keine Profil- oder Gesundheitsdaten." right={<Switch on={s.onlineFood} onChange={v => saveS({ onlineFood: v })} label="Open Food Facts" />} />
      <p className="tiny faint">Es gibt keine Konten, keine Werbung, kein Tracking und keine öffentlichen Profile. Es sind keine API-Schlüssel in der App hinterlegt.</p>
    </Section>

    <Section icon={<Database />} title="Daten sichern & verwalten" hint={s.lastBackupAt ? `Letzte Sicherung: ${new Date(s.lastBackupAt).toLocaleString('de-AT')}` : 'Noch keine Sicherung erstellt'}><Data /></Section>

    <Section icon={<Cloud />} title="Integrationen – ehrlicher Status">
      <div className="list">{[['Lokale Speicherung (IndexedDB)', 'aktiv', 'good'], ['Offline-Betrieb (Service Worker)', 'aktiv', 'good'], ['Open Food Facts', s.onlineFood ? 'aktiv (Opt-in)' : 'aus (Opt-in)', s.onlineFood ? 'good' : undefined], ['Barcode-Scanner (Kamera)', 'aktiv', 'good'], ['Benachrichtigungen', notifSupport().permission === 'granted' ? 'erlaubt (nur bei geöffneter App)' : 'nicht erlaubt', undefined], ['Kalender-Erinnerungen (.ics)', 'aktiv', 'good'], ['Apple Health / Apple Watch', 'nicht verfügbar', 'warn'], ['Cloud-Sync / Konten', 'nicht verfügbar – Sicherung per Datei', 'warn'], ['KI-Chat / Foto-Erkennung', 'nicht verfügbar', 'warn']].map(([n, st, t]) => <div key={n} className="li"><div className="grow">{n}</div><Pill tone={t as any}>{st}</Pill></div>)}</div>
    </Section>

    <Card className="center"><div className="tiny faint">AUFBAU · Version 1.0 · Daten lokal · Keine medizinische Beratung</div></Card>
  </div>;
}

function Macros() {
  const { data: d, today } = useApp(); const toast = useToast(); const s = d.settings; const cur = targetOn(d, today); const w = avgWeightNow(d, today);
  const [m, setM] = useState({ kcal: cur.kcal as number | null, protein: cur.protein as number | null, carbs: cur.carbs as number | null, fat: cur.fat as number | null }); const [ruleOpen, setRuleOpen] = useState(false);
  const res = computeMacros({ kcal: cur.kcal, weightKg: w, proteinPerKg: s.proteinPerKg, fatMode: s.fatMode, fatPct: s.fatPct, fatPerKg: s.fatPerKg });
  const sum = kcalFromMacros({ protein: m.protein ?? 0, carbs: m.carbs ?? 0, fat: m.fat ?? 0 }); const mismatch = m.kcal ? Math.abs(sum - m.kcal) / m.kcal > 0.05 : false;
  const r = s.adjustRules; const setR = (k: keyof AdjustRules, v: number | null) => v !== null && saveS({ adjustRules: { ...r, [k]: v } });
  return <>
    <Field label="Makro-Modus"><Seg value={s.macroMode} onChange={async v => { await saveS({ macroMode: v }); if (v === 'auto') { await maybeUpdateAutoMacros(today, true); toast('Makros folgen jetzt deinem Gewicht'); } }} options={[{ v: 'manual', label: 'Manuell' }, { v: 'auto', label: 'Automatisch' }]} /></Field>
    <p className="tiny faint">{s.macroMode === 'auto' ? `Automatisch: Protein ${fmt(s.proteinPerKg, 1)} g/kg, Fett ${s.fatMode === 'pct' ? fmt(s.fatPct) + ' % der Kalorien' : fmt(s.fatPerKg, 1) + ' g/kg'}, Rest Kohlenhydrate. Wird höchstens einmal pro Woche an das Ø-Gewicht angepasst.` : 'Manuell: deine Werte gelten, bis du sie änderst. Beim Kalorienwechsel durch Empfehlungen werden Makros trotzdem passend vorgeschlagen.'}</p>
    <div className="grid2"><NumField label="Protein (g/kg)" value={s.proteinPerKg} onChange={v => v && saveS({ proteinPerKg: v })} step={0.1} decimals={1} min={1.2} max={3} /><Field label="Fett nach"><Seg value={s.fatMode} onChange={v => saveS({ fatMode: v })} options={[{ v: 'pct', label: '% kcal' }, { v: 'perKg', label: 'g/kg' }]} /></Field></div>
    {s.fatMode === 'pct' ? <NumField label="Fettanteil (% der Kalorien)" value={s.fatPct} onChange={v => v && saveS({ fatPct: v })} step={1} min={15} max={40} unit="%" /> : <NumField label="Fett (g/kg)" value={s.fatPerKg} onChange={v => v && saveS({ fatPerKg: v })} step={0.1} decimals={1} min={0.6} max={2} />}
    <div className="card flat"><div className="eyebrow">Vorschlag bei {fmt(cur.kcal)} kcal und {fmt(w, 1)} kg</div><div className="num h3">{res.protein} g P · {res.carbs} g KH · {res.fat} g F</div>{res.warnings.map(x => <p key={x} className="tiny" style={{ color: 'var(--warn)' }}>{x}</p>)}</div>
    <div className="eyebrow">Tagesziel manuell setzen</div>
    <div className="grid2"><NumField label="Kalorien" value={m.kcal} onChange={v => setM({ ...m, kcal: v })} step={50} bigStep={100} max={7000} /><NumField label="Protein (g)" value={m.protein} onChange={v => setM({ ...m, protein: v })} max={500} /><NumField label="Kohlenhydrate (g)" value={m.carbs} onChange={v => setM({ ...m, carbs: v })} step={5} max={1000} /><NumField label="Fett (g)" value={m.fat} onChange={v => setM({ ...m, fat: v })} max={400} /></div>
    {mismatch && <p className="tiny" style={{ color: 'var(--warn)' }}>Die Makros ergeben rechnerisch {fmt(sum)} kcal – mehr als 5 % Abweichung zum Kalorienwert.</p>}
    <div className="row wrap" style={{ gap: 8 }}><button className="btn secondary" disabled={!m.kcal} onClick={() => { if (!m.kcal) return; const t = targetsForKcal(d, m.kcal, today); setM({ ...t }); }}>Makros aus Kalorien berechnen</button>
      <button className="btn" disabled={!m.kcal || m.kcal < 1000 || (m.protein ?? 0) < 0} onClick={async () => { await setTargets({ kcal: m.kcal!, protein: m.protein ?? 0, carbs: m.carbs ?? 0, fat: m.fat ?? 0 }, 'Manuell geändert', 'manual', today); toast('Ziel gilt ab heute'); }}><Check />Ziel speichern</button></div>
    <p className="tiny faint">Änderungen gelten ab heute; frühere Tage behalten ihr damaliges Ziel.</p>
    <div className="spread"><div><div style={{ fontWeight: 600 }}>Regeln der Kalorien-Anpassung</div><div className="tiny muted">Schwellen für Empfehlungen</div></div><button className="btn ghost sm" onClick={() => setRuleOpen(true)}>Anzeigen</button></div>
    <Sheet open={ruleOpen} onClose={() => setRuleOpen(false)} full title="Anpassungsregeln" footer={<button className="btn secondary block" onClick={() => saveS({ adjustRules: { ...DEFAULT_RULES } as AdjustRules })}>Auf Standard zurücksetzen</button>}>
      <p className="small muted">Die Standardwerte folgen deinen Vorgaben (z. B. 0,25–0,5 % pro Woche halten, mindestens 14 Tage Beobachtung, 14 Tage Pause nach einer Änderung). Ändere sie nur mit gutem Grund.</p>
      <div className="grid2"><NumField label="Beobachtung (Tage)" value={r.minObservationDays} onChange={v => setR('minObservationDays', v)} min={7} max={60} /><NumField label="Wiegungen/Woche min." value={r.minWeighInsPerWeek} onChange={v => setR('minWeighInsPerWeek', v)} min={2} max={7} /><NumField label="Dok. Tage von 14 min." value={r.minDocumentedDaysOf14} onChange={v => setR('minDocumentedDaysOf14', v)} min={3} max={14} /><NumField label="Pause nach Änderung (Tage)" value={r.cooldownDays} onChange={v => setR('cooldownDays', v)} min={7} max={42} />
        <NumField label="Erhöhung bei Verlust (kcal)" value={r.lossKcal} onChange={v => setR('lossKcal', v)} step={50} max={500} /><NumField label="Erhöhung sehr langsam (kcal)" value={r.veryLowKcal} onChange={v => setR('veryLowKcal', v)} step={25} max={500} /><NumField label="Erhöhung langsam (kcal)" value={r.lowKcal} onChange={v => setR('lowKcal', v)} step={25} max={500} /><NumField label="Senkung min. (kcal)" value={r.highReduceKcalMin} onChange={v => setR('highReduceKcalMin', v)} step={25} max={500} /><NumField label="Senkung max. (kcal)" value={r.highReduceKcalMax} onChange={v => setR('highReduceKcalMax', v)} step={25} max={500} />
        <NumField label="„Sehr langsam“ unter (%)" value={r.veryLowPct} onChange={v => setR('veryLowPct', v)} step={0.01} decimals={2} max={1} /><NumField label="„Zu schnell“ ab (%)" value={r.tooFastPct} onChange={v => setR('tooFastPct', v)} step={0.05} decimals={2} max={3} /><NumField label="Ausreißer ab (kg)" value={r.outlierKg} onChange={v => setR('outlierKg', v)} step={0.1} decimals={1} max={5} /></div>
    </Sheet>
  </>;
}

function Reminders() {
  const { data: d, today } = useApp(); const toast = useToast(); const s = d.settings; const [ns, setNs] = useState(notifSupport());
  const upd = (id: string, patch: Partial<ReminderCfg>) => saveS({ reminders: s.reminders.map(r => r.id === id ? { ...r, ...patch } : r) });
  const ask = async () => { try { const r = await Notification.requestPermission(); setNs(notifSupport()); toast(r === 'granted' ? 'Benachrichtigungen erlaubt' : 'Nicht erlaubt'); } catch { toast('Anfrage nicht möglich.'); } };
  return <>
    <div className="card note flat"><div className="small"><b>So funktionieren Erinnerungen:</b> Auf dem iPhone kann eine installierte Web-App ohne eigenen Server keine Hintergrund-Pushes senden. AUFBAU meldet sich daher, <b>solange die App geöffnet oder kurz im Hintergrund aktiv ist</b>, und nur, wenn die Aufgabe noch offen ist. Für zuverlässige Alarme exportiere die Erinnerungen als Kalenderdatei – Apple Kalender klingelt dann zur Zeit auch bei geschlossener App.</div></div>
    <Row title="Benachrichtigungen" sub={!ns.supported ? 'Dieser Browser unterstützt sie nicht.' : ns.ios && !ns.standalone ? 'Auf dem iPhone zuerst zum Home-Bildschirm hinzufügen (iOS 16.4+).' : ns.permission === 'granted' ? 'Erlaubt' : ns.permission === 'denied' ? 'Blockiert – in den Systemeinstellungen ändern.' : 'Noch nicht erlaubt'}
      right={ns.supported && ns.permission === 'default' && (!ns.ios || ns.standalone) ? <button className="btn sm" onClick={ask}>Erlauben</button> : ns.permission === 'granted' ? <button className="btn secondary sm" onClick={async () => { const ok = await showNotification('AUFBAU', 'Test: So sieht eine Erinnerung aus.', 'test'); toast(ok ? 'Test gesendet' : 'Test fehlgeschlagen'); }}>Testen</button> : <span />} />
    <div className="list">{s.reminders.map(r => <div key={r.id} className="li" style={{ flexWrap: 'wrap' }}><div className="grow"><div style={{ fontWeight: 600 }}>{r.label}</div><div className="tiny muted">{r.weekdays ? 'Nur sonntags' : 'Täglich'} · {r.message}</div></div><input type="time" className="input" style={{ width: 104 }} value={r.time} onChange={e => e.target.value && upd(r.id, { time: e.target.value })} /><Switch on={r.enabled} onChange={v => upd(r.id, { enabled: v })} label={r.label} /></div>)}</div>
    <Row title="Ruhezeit" sub={s.quietHours.enabled ? `${s.quietHours.from} – ${s.quietHours.to}: keine Erinnerungen` : 'Keine Ruhezeit'} right={<Switch on={s.quietHours.enabled} onChange={v => saveS({ quietHours: { ...s.quietHours, enabled: v } })} label="Ruhezeit" />} />
    {s.quietHours.enabled && <div className="grid2"><Field label="Von"><input className="input" type="time" value={s.quietHours.from} onChange={e => saveS({ quietHours: { ...s.quietHours, from: e.target.value } })} /></Field><Field label="Bis"><input className="input" type="time" value={s.quietHours.to} onChange={e => saveS({ quietHours: { ...s.quietHours, to: e.target.value } })} /></Field></div>}
    <NumField label="Mindestabstand zwischen Erinnerungen" value={s.minGapMin} onChange={v => v !== null && saveS({ minGapMin: v })} step={5} min={0} max={180} unit="Min." />
    <button className="btn secondary block" onClick={async () => { const b = new Blob([buildIcs(s.reminders.filter(r => r.enabled), today)], { type: 'text/calendar' }); await saveFile(b, 'aufbau-erinnerungen.ics'); }}><CalendarPlus />Als Kalenderdatei exportieren (.ics)</button>
    <p className="tiny faint">Die Kalenderdatei enthält wiederkehrende Termine mit Alarm. Sie weiß nicht, ob eine Aufgabe schon erledigt ist – das prüft nur die App.</p>
  </>;
}

function Data() {
  const { data: d } = useApp(); const toast = useToast(); const [busy, setBusy] = useState(''); const [imp, setImp] = useState<any>(null); const [wipe, setWipe] = useState(false); const [typed, setTyped] = useState(''); const [photos, setPhotos] = useState(true);
  const stamp = () => new Date().toISOString().slice(0, 10);
  const run = async (k: string, fn: () => Promise<void>) => { setBusy(k); try { await fn(); } catch (e: any) { console.error(e); toast('Das hat nicht geklappt: ' + (e?.message ?? 'Fehler')); } setBusy(''); };
  return <>
    <Row title="Fotos in Sicherung einschließen" sub="Fortschrittsfotos machen die Datei deutlich größer." right={<Switch on={photos} onChange={setPhotos} label="Fotos" />} />
    <button className="btn block" disabled={!!busy} onClick={() => run('json', async () => { const r = await saveFile(await backupBlob(photos), `AUFBAU-Sicherung-${stamp()}.json`); await saveS({ lastBackupAt: Date.now() }); toast(r === 'shared' ? 'Sicherung bereit' : 'Sicherung heruntergeladen'); })}><FileJson />{busy === 'json' ? 'Erstelle …' : 'Vollständige Sicherung (JSON)'}</button>
    <div className="grid2"><button className="btn secondary" disabled={!!busy} onClick={() => run('csv', async () => { await saveFile(zip(await csvFiles()), `AUFBAU-Tabellen-${stamp()}.zip`); })}><FileSpreadsheet />CSV (ZIP)</button><button className="btn secondary" disabled={!!busy} onClick={() => run('pdf', async () => { await saveFile(await pdfReport(), `AUFBAU-Bericht-${stamp()}.pdf`); })}><FileText />PDF-Bericht</button></div>
    <p className="tiny faint">Tipp: Speichere die Sicherung in „Dateien“ → iCloud Drive. So hast du sie auch, wenn das Handy getauscht wird. Safari kann Web-App-Daten nach längerer Nichtnutzung löschen – regelmäßig sichern!</p>
    <label className="btn secondary block"><Upload />Sicherung importieren<input type="file" accept="application/json,.json" hidden onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setImp(JSON.parse(await f.text())); } catch { toast('Die Datei konnte nicht gelesen werden.'); } }} /></label>
    <button className="btn danger block" onClick={() => setWipe(true)}><Trash2 />Alle Daten löschen</button>
    <Sheet open={!!imp} onClose={() => setImp(null)} title="Sicherung importieren">
      <p className="small muted">Gefunden: {imp?.data?.weights?.length ?? 0} Gewichte, {imp?.data?.sessions?.length ?? 0} Trainings, {imp?.data?.foodLog?.length ?? 0} Mahlzeiten-Einträge, {imp?.photos?.length ?? 0} Fotos{imp?.exportedAt ? ` (erstellt ${new Date(imp.exportedAt).toLocaleDateString('de-AT')})` : ''}.</p>
      <button className="btn danger block" onClick={() => run('imp', async () => { const r = await importBackup(imp, 'replace'); setImp(null); toast(r.ok ? 'Sicherung wiederhergestellt – bisherige Daten ersetzt' : r.error ?? 'Import fehlgeschlagen'); })}>Ersetzen (aktuelle Daten werden überschrieben)</button>
      <button className="btn secondary block" onClick={() => run('imp', async () => { const r = await importBackup(imp, 'merge'); setImp(null); toast(r.ok ? 'Sicherung zusammengeführt' : r.error ?? 'Import fehlgeschlagen'); })}>Zusammenführen (bestehende Einträge bleiben, gleiche Einträge werden aktualisiert)</button>
    </Sheet>
    <Sheet open={wipe} onClose={() => { setWipe(false); setTyped(''); }} title="Alle Daten löschen?" footer={<button className="btn danger block lg" disabled={typed.trim().toUpperCase() !== 'LÖSCHEN'} onClick={() => run('wipe', async () => { await wipeAll(); setWipe(false); setTyped(''); toast('Alle Daten gelöscht'); })}>Endgültig löschen</button>}>
      <p className="small">Profil, Gewicht, Ernährung, Trainings, Fotos und Einstellungen werden unwiderruflich von diesem Gerät entfernt. Erstelle vorher eine Sicherung, falls du die Daten behalten möchtest.</p>
      <TextField label="Zur Bestätigung „LÖSCHEN“ eingeben" value={typed} onChange={setTyped} />
    </Sheet>
    <span className="hide">{d.weights.length}{Download.name}{Info.name}{X.name}</span>
  </>;
}
