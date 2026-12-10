/** Zahlenformat und -eingabe nach deutscher Konvention (Komma als Dezimaltrenner). */
const nf = new Map<number, Intl.NumberFormat>();
export function fmt(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  let f = nf.get(digits);
  if (!f) { f = new Intl.NumberFormat('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits }); nf.set(digits, f); }
  const s = f.format(Math.abs(n) < 0.5 * Math.pow(10, -digits) ? 0 : n);
  return s;
}
export function fmtSigned(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  const s = fmt(n, digits); const z = Number(s.replace(/\./g, '').replace(',', '.')) === 0;
  return (n > 0 && !z ? '+' : n < 0 && !z ? '−' : '') + s.replace('-', '');
}
/** Gewichte: 30 → "30", 32,5 → "32,5", 31,25 → "31,25" */
export function fmtLoad(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  const r = Math.round(n * 100) / 100;
  return new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 }).format(r);
}
/** Akzeptiert "66,2", "66.2", " 66,2 kg ". Tausenderpunkte ("1.850") werden nur erkannt, wenn exakt 3 Ziffern folgen und kein Komma vorkommt. */
export function parseNum(input: string | number | null | undefined): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? input : null;
  if (input == null) return null;
  let s = String(input).trim().replace(/\s|kg|g|kcal|cm|ml|%/gi, '');
  if (!s) return null;
  if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.includes(',')) s = s.replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const round = (n: number, d = 0) => { const f = Math.pow(10, d); return Math.round((n + Number.EPSILON) * f) / f; };
export const roundTo = (n: number, step: number) => Math.round(n / step) * step;
export const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
export const mean = (a: number[]) => (a.length ? sum(a) / a.length : NaN);
export function median(a: number[]): number {
  if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
export const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
