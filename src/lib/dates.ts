/** Datums-Helfer. Tagesschlüssel werden immer in der konfigurierten Zeitzone gebildet (Standard Europe/Vienna). */
import type { DateKey } from '../data/types';

export const DEFAULT_TZ = 'Europe/Vienna';
const fmtCache = new Map<string, Intl.DateTimeFormat>();
function dtf(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    fmtCache.set(tz, f);
  }
  return f;
}
export function zonedParts(ts: number, tz = DEFAULT_TZ) {
  const p: Record<string, string> = {};
  for (const x of dtf(tz).formatToParts(new Date(ts))) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute, s: +p.second };
}
export function dateKey(ts: number = Date.now(), tz = DEFAULT_TZ): DateKey {
  const { y, m, d } = zonedParts(ts, tz);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
export function minutesOfDay(ts: number = Date.now(), tz = DEFAULT_TZ): number {
  const { h, min } = zonedParts(ts, tz);
  return h * 60 + min;
}
/** Kalendertage als UTC-Mitternacht → DST-sichere Tagesarithmetik. */
export function keyToUtc(k: DateKey): number {
  const [y, m, d] = k.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
export function utcToKey(ms: number): DateKey {
  const dt = new Date(ms);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}
export function addDays(k: DateKey, n: number): DateKey { return utcToKey(keyToUtc(k) + n * 86400000); }
export function diffDays(a: DateKey, b: DateKey): number { return Math.round((keyToUtc(a) - keyToUtc(b)) / 86400000); }
/** Wochentag 1 = Montag … 7 = Sonntag */
export function weekdayOf(k: DateKey): number { const d = new Date(keyToUtc(k)).getUTCDay(); return d === 0 ? 7 : d; }
export function weekStartOf(k: DateKey): DateKey { return addDays(k, 1 - weekdayOf(k)); }
export function range(from: DateKey, to: DateKey): DateKey[] {
  const out: DateKey[] = []; const n = diffDays(to, from);
  for (let i = 0; i <= n; i++) out.push(addDays(from, i));
  return out;
}
export function ageOn(birth: DateKey, on: DateKey): number {
  const [by, bm, bd] = birth.split('-').map(Number); const [y, m, d] = on.split('-').map(Number);
  let age = y - by; if (m < bm || (m === bm && d < bd)) age--; return age;
}
export const WEEKDAYS_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const WEEKDAYS_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export function fmtDateLong(k: DateKey): string {
  return new Intl.DateTimeFormat('de-AT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(keyToUtc(k));
}
export function fmtDateShort(k: DateKey): string {
  return new Intl.DateTimeFormat('de-AT', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(keyToUtc(k));
}
export function fmtDateFull(k: DateKey): string {
  return new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(keyToUtc(k));
}
export function fmtMonthYear(k: DateKey): string {
  return new Intl.DateTimeFormat('de-AT', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(keyToUtc(k));
}
export function parseHM(s: string): number { const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0); }
export function fmtHM(min: number): string { const h = Math.floor(min / 60) % 24; const m = min % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
export function fmtDuration(sec: number): string {
  sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600); const m = Math.floor((sec % 3600) / 60); const s = sec % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
