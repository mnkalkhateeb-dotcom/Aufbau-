import type { ReminderCfg } from '../data/types';
import { addDays, dateKey } from './dates';
/** iCalendar-Export der Erinnerungen (Europe/Vienna). In Apple Kalender importiert, lösen sie Alarme auch bei geschlossener App aus. */
const VTZ = `BEGIN:VTIMEZONE\r\nTZID:Europe/Vienna\r\nBEGIN:DAYLIGHT\r\nTZOFFSETFROM:+0100\r\nTZOFFSETTO:+0200\r\nTZNAME:CEST\r\nDTSTART:19700329T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU\r\nEND:DAYLIGHT\r\nBEGIN:STANDARD\r\nTZOFFSETFROM:+0200\r\nTZOFFSETTO:+0100\r\nTZNAME:CET\r\nDTSTART:19701025T030000\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU\r\nEND:STANDARD\r\nEND:VTIMEZONE\r\n`;
const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
export function buildIcs(reminders: ReminderCfg[], startDay = dateKey()): string {
  const day = startDay.replace(/-/g, '');
  const ev = reminders.filter(r => r.enabled).map(r => {
    const [h, m] = r.time.split(':'); const end = String(Math.floor((+h * 60 + +m + 5) / 60) % 24).padStart(2, '0') + String((+h * 60 + +m + 5) % 60).padStart(2, '0');
    const rr = r.weekdays?.length ? `FREQ=WEEKLY;BYDAY=${r.weekdays.map(w => BYDAY[w - 1]).join(',')}` : 'FREQ=DAILY';
    return `BEGIN:VEVENT\r\nUID:aufbau-${r.id}@aufbau.local\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z\r\nDTSTART;TZID=Europe/Vienna:${day}T${h}${m}00\r\nDTEND;TZID=Europe/Vienna:${day}T${end}00\r\nRRULE:${rr}\r\nSUMMARY:${esc('AUFBAU · ' + r.label)}\r\nDESCRIPTION:${esc(r.message)}\r\nTRANSP:TRANSPARENT\r\nBEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:${esc(r.message)}\r\nTRIGGER:PT0M\r\nEND:VALARM\r\nEND:VEVENT\r\n`;
  }).join('');
  void addDays;
  return `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//AUFBAU//Erinnerungen//DE\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:AUFBAU Erinnerungen\r\n${VTZ}${ev}END:VCALENDAR\r\n`;
}
