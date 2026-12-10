import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { liveQuery } from 'dexie';
import { AppData, loadAll } from '../data/appData';
import { dateKey } from '../lib/dates';

interface Ctx { data: AppData; today: string; now: number }
const C = createContext<Ctx | null>(null);

/** Abonniert alle Tabellen; jede Änderung (auch aus anderen Tabs) aktualisiert die Oberfläche. */
export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const sub = liveQuery(() => loadAll()).subscribe({ next: v => v && setData(v), error: e => console.error('DB', e) });
    return () => sub.unsubscribe();
  }, []);
  useEffect(() => {
    const tick = () => setNow(Date.now()); const t = setInterval(tick, 20000);
    const vis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', vis); window.addEventListener('focus', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); window.removeEventListener('focus', tick); };
  }, []);
  const tz = data?.settings.timezone;
  const today = useMemo(() => dateKey(now, tz), [now, tz]);
  const value = useMemo(() => (data ? { data, today, now } : null), [data, today, now]);
  if (!value) return null;
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useApp() { const c = useContext(C); if (!c) throw new Error('DataProvider fehlt'); return c; }
