import { db } from '../data/db';
import { exportBackup } from '../data/services';
import { loadAll } from '../data/appData';
import { fmtDateFull } from './dates';
import { sessionVolume, sessionSetsCount } from './derive';

/** CSV in deutscher Excel-Konvention: Semikolon, Dezimalkomma, UTF-8 mit BOM. */
const cell = (v: unknown) => { if (v === undefined || v === null) return ''; const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (rows: unknown[][]) => '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n');
export async function csvFiles(): Promise<Record<string, string>> {
  const d = (await loadAll())!; const f: Record<string, string> = {};
  f['gewicht.csv'] = toCsv([['Datum', 'Gewicht_kg', 'Notiz'], ...d.weights.map(w => [w.date, w.kg, w.note])]);
  f['checkins.csv'] = toCsv([['Datum', 'Gewicht_kg', 'Schlaf_h', 'Schlafqualität_1-5', 'Erholung_1-5', 'Muskelkater_1-5', 'Muskelgruppen', 'Energie_1-5', 'Stress_1-5', 'Schmerzen', 'Notiz', 'Schritte', 'Übersprungen'], ...d.checkins.map(c => [c.date, c.weightKg, c.sleepHours, c.sleepQuality, c.recovery, c.soreness, c.soreMuscles?.join(','), c.energy, c.stress, c.pain ? 'ja' : '', c.painNote, c.steps, c.skipped ? 'ja' : ''])]);
  f['ernaehrung.csv'] = toCsv([['Datum', 'Mahlzeit', 'Name', 'Menge', 'Einheit', 'kcal', 'Protein_g', 'Kohlenhydrate_g', 'Fett_g', 'Ballaststoffe_g', 'Zucker_g', 'Ges_Fettsäuren_g', 'Salz_g', 'Schätzung'], ...d.foodLog.map(e => [e.date, e.slot, e.name, e.amount, e.unit, e.kcal, e.protein, e.carbs, e.fat, e.fiber, e.sugar, e.satFat, e.salt, e.estimate ? 'ja' : ''])]);
  f['zielwerte.csv'] = toCsv([['Gültig_ab', 'kcal', 'Protein_g', 'Kohlenhydrate_g', 'Fett_g', 'Quelle', 'Begründung'], ...[...d.targets].sort((a, b) => a.createdAt - b.createdAt).map(t => [t.effectiveFrom, t.kcal, t.protein, t.carbs, t.fat, t.source, t.reason])]);
  const sets: unknown[][] = [['Datum', 'Training', 'Übung', 'Gerät', 'Satztyp', 'Satz', 'Gewicht', 'Wiederholungen', 'RIR', 'Status']];
  for (const s of d.sessions) for (const e of s.exercises) e.sets.forEach((x, i) => sets.push([s.date, s.dayName, e.nameDe, e.machineKey.replace('|', ' '), x.type, i + 1, x.weight, x.reps, x.rir, s.status]));
  f['training_saetze.csv'] = toCsv(sets);
  f['training_einheiten.csv'] = toCsv([['Datum', 'Training', 'Status', 'Dauer_min', 'Arbeitssätze', 'Volumen_kg'], ...d.sessions.map(s => [s.date, s.dayName, s.status, s.endedAt ? Math.round((s.endedAt - s.startedAt - s.pausedMs) / 60000) : '', sessionSetsCount(s), Math.round(sessionVolume(s, s.bodyKg))])]);
  f['koerpermasse.csv'] = toCsv([['Datum', 'Körperfett_%', 'Bauch', 'Brust', 'Schulter', 'Oberarm_L', 'Oberarm_R', 'Unterarm', 'Hüfte', 'Oberschenkel', 'Wade'], ...d.measurements.map(m => [m.date, m.bodyFat, m.waist, m.chest, m.shoulders, m.armL, m.armR, m.forearm, m.hip, m.thigh, m.calf])]);
  return f;
}
/** Minimaler ZIP-Writer (ohne Kompression) – genügt für CSV-Bündel. */
const crcT = (() => { const t: number[] = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (b: Uint8Array) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(files: Record<string, string>): Blob {
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const central: Uint8Array[] = []; let off = 0;
  const u16 = (n: number) => [n & 255, (n >> 8) & 255], u32 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  for (const [name, content] of Object.entries(files)) {
    const nb = enc.encode(name), data = enc.encode(content), crc = crc32(data);
    const lh = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), 0, 0, ...nb]);
    parts.push(lh, data);
    central.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(off), ...nb]));
    off += lh.length + data.length;
  }
  const cs = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(central.length), ...u16(central.length), ...u32(cs), ...u32(off), 0, 0]);
  return new Blob([...parts, ...central, end] as BlobPart[], { type: 'application/zip' });
}
/** Datei speichern: auf iOS bevorzugt über das Teilen-Menü (Dateien/iCloud), sonst Download. */
export async function saveFile(blob: Blob, filename: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: blob.type });
  try { if ((navigator as any).canShare?.({ files: [file] })) { await (navigator as any).share({ files: [file], title: filename }); return 'shared'; } } catch (e: any) { if (e?.name === 'AbortError') return 'shared'; }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); return 'downloaded';
}
export async function backupBlob(includePhotos: boolean) { return new Blob([JSON.stringify(await exportBackup(includePhotos))], { type: 'application/json' }); }
export async function pdfReport(): Promise<Blob> {
  const { jsPDF } = await import('jspdf'); const d = (await loadAll())!; const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 18; const W = 190; const line = (t: string, size = 10, bold = false, gap = 5.5) => { if (y > 280) { doc.addPage(); y = 18; } doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); const parts = doc.splitTextToSize(t, W) as string[]; for (const p of parts) { doc.text(p, 10, y); y += gap; } };
  const f1 = (n: number | null | undefined) => (n == null ? '–' : n.toFixed(1).replace('.', ','));
  line('AUFBAU – Fortschrittsbericht', 18, true, 9); line(`Erstellt am ${fmtDateFull(new Date().toISOString().slice(0, 10))}`, 9); y += 3;
  const p = d.profile; line('Profil', 13, true); line(`Größe ${p.heightCm} cm · Startgewicht ${f1(p.startWeightKg)} kg · Phase ${p.phase === 'bulk' ? 'Aufbau' : p.phase === 'cut' ? 'Diät' : 'Erhaltung'} · Ziele ${p.goalWeights.first} / ${p.goalWeights.second} kg`); y += 2;
  const last = d.weights[d.weights.length - 1]; line('Gewicht', 13, true); line(last ? `Letzte Messung: ${f1(last.kg)} kg am ${fmtDateFull(last.date)} · ${d.weights.length} Messungen` : 'Noch keine Messungen.');
  d.weights.slice(-30).forEach(w => line(`${fmtDateFull(w.date)}   ${f1(w.kg)} kg`, 9, false, 4.6)); y += 3;
  line('Zielwerte (Verlauf)', 13, true); [...d.targets].sort((a, b) => a.createdAt - b.createdAt).forEach(t => line(`${t.effectiveFrom === '1970-01-01' ? 'Start' : fmtDateFull(t.effectiveFrom)}: ${t.kcal} kcal · P ${t.protein} g · KH ${t.carbs} g · F ${t.fat} g – ${t.reason}`, 9, false, 4.8)); y += 3;
  line('Trainingseinheiten', 13, true); d.sessions.filter(s => s.status !== 'active').slice(-40).forEach(s => line(`${fmtDateFull(s.date)}  ${s.dayName}  ·  ${sessionSetsCount(s)} Sätze  ·  ${Math.round(sessionVolume(s, s.bodyKg))} kg Volumen${s.status === 'aborted' ? '  (abgebrochen)' : ''}`, 9, false, 4.8)); y += 3;
  line('Wochenberichte', 13, true); [...d.reports].sort((a, b) => a.weekStart.localeCompare(b.weekStart)).slice(-8).forEach(r => { const x = r.data as any; line(`Woche ab ${fmtDateFull(r.weekStart)}: Gewicht ${f1(x.currentWeight)} kg · Training ${x.sessionsDone}/${x.sessionsPlanned} · Ø ${x.avgKcal ? Math.round(x.avgKcal) : '–'} kcal`, 9, false, 4.8); });
  line('Hinweis: Auswertungen sind Orientierungshilfen und keine medizinische Beratung.', 8);
  return doc.output('blob');
}
void db;
