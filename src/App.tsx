import { useEffect, useRef, useState } from 'react';
import { BarChart3, Dumbbell, Home, Settings as Cog, Sparkles, Utensils } from 'lucide-react';
import { DataProvider, useApp } from './hooks/useData';
import { go, useRoute } from './hooks/useRoute';
import { ToastProvider, useToast, cx } from './ui/kit';
import { UIProvider } from './ui/globals';
import { LogoMark } from './ui/Logo';
import { Heute } from './screens/Heute';
import { Training } from './screens/Training';
import { SessionScreen } from './screens/Session';
import { Ernaehrung } from './screens/Ernaehrung';
import { Fortschritt } from './screens/Fortschritt';
import { Coach } from './screens/Coach';
import { Einstellungen } from './screens/Einstellungen';
import { Onboarding } from './screens/Onboarding';
import { activeSession } from './lib/derive';
import { dueReminders, notifSupport, showNotification } from './lib/reminders';
import { db } from './data/db';
import { ensureSeeded, ensureWeeklyReports, maybeUpdateAutoMacros, requestPersistence, runAdjustmentCycle, syncAchievements } from './data/services';
import { dateKey } from './lib/dates';
import { evaluateAchievements } from './lib/achievements';
import { loadAll } from './data/appData';

const TABS = [
  { id: 'heute', label: 'Heute', icon: Home }, { id: 'training', label: 'Training', icon: Dumbbell }, { id: 'ernaehrung', label: 'Ernährung', icon: Utensils },
  { id: 'fortschritt', label: 'Fortschritt', icon: BarChart3 }, { id: 'coach', label: 'Coach', icon: Sparkles },
] as const;

/** Tägliche Hintergrundjobs: Wochenberichte, Kalorienprüfung, Auto-Makros, Meilensteine. */
function Jobs() {
  const { data: d, today } = useApp(); const toast = useToast(); const ran = useRef('');
  const weights = d.weights.length, sessions = d.sessions.length;
  useEffect(() => {
    const key = `${today}|${weights}|${sessions}`; if (ran.current === key) return; ran.current = key;
    (async () => {
      try {
        await ensureWeeklyReports(today);
        const r = await runAdjustmentCycle(today);
        if (r.created) toast(r.auto ? 'Kalorienziel automatisch angepasst' : 'Neue Kalorien-Empfehlung im Coach');
        await maybeUpdateAutoMacros(today);
        const ach = await syncAchievements(today); if (ach.length) { const all = evaluateAchievements((await loadAll())!, today); toast(`Neuer Meilenstein: ${all.find(a => a.id === ach[0])?.title ?? ach[0]}`); }
      } catch (e) { console.error('Jobs', e); }
    })();
  }, [today, weights, sessions]);
  return null;
}

/** Erinnerungen: laufen, solange die App geöffnet ist (iOS erlaubt ohne Server keine Hintergrund-Push). */
function Reminders() {
  const app = useApp(); const toast = useToast(); const ref = useRef(app); ref.current = app;
  useEffect(() => {
    const tick = async () => {
      const { data, today, now } = ref.current; const t = Date.now(); void now;
      const fired = new Set(data.reminderLog.map(r => r.key)); const last = Math.max(0, ...data.reminderLog.map(r => r.firedAt));
      const due = dueReminders(data, t, today, fired, last); if (!due.length) return;
      const x = due[0]; await db.reminderLog.put({ key: x.key, firedAt: t });
      const ns = notifSupport(); let shown = false;
      if (ns.supported && ns.permission === 'granted') shown = await showNotification(x.cfg.label, x.message, x.cfg.id);
      if (!shown || document.visibilityState === 'visible') toast(`${x.cfg.label}: ${x.message}`);
    };
    const i = setInterval(tick, 30000); const t0 = setTimeout(tick, 4000); return () => { clearInterval(i); clearTimeout(t0); };
  }, []);
  return null;
}

function Theme() {
  const { data } = useApp(); const th = data.settings.theme;
  useEffect(() => {
    const apply = () => { const dark = th === 'dark' || (th === 'system' && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#090b0d' : '#f3f5f4'); };
    apply(); const m = matchMedia('(prefers-color-scheme: dark)'); m.addEventListener('change', apply); return () => m.removeEventListener('change', apply);
  }, [th]);
  useEffect(() => { document.documentElement.classList.toggle('reduce-motion', data.settings.reducedMotion); }, [data.settings.reducedMotion]);
  return null;
}

function Shell() {
  const { data: d } = useApp(); const r = useRoute(); const [sec = 'heute', sub] = r.path; const scroller = useRef<HTMLDivElement>(null);
  const act = activeSession(d); const launched = useRef(false);
  useEffect(() => { if (launched.current) return; launched.current = true; if (act && sec !== 'training') go('/training/session'); }, []);
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [sec, sub]);
  if (!d.settings.onboardingDone) return <div className="app"><Onboarding /></div>;
  if (sec === 'training' && sub === 'session') return <SessionScreen />;
  const tab = TABS.some(t => t.id === sec) ? sec : sec === 'einstellungen' ? 'einstellungen' : 'heute';
  return <div className="app">
    <header className="topbar"><button className="brand" onClick={() => go('/heute')} aria-label="Zur Startseite"><LogoMark size={26} />AUFBAU</button>
      <button className={cx('iconbtn', tab === 'einstellungen' && 'on')} aria-label="Profil und Einstellungen" onClick={() => go(tab === 'einstellungen' ? '/heute' : '/einstellungen')}><Cog /></button></header>
    <main className="scroll" ref={scroller}>
      {tab === 'heute' && <Heute />}{tab === 'training' && <Training />}{tab === 'ernaehrung' && <Ernaehrung />}{tab === 'fortschritt' && <Fortschritt />}{tab === 'coach' && <Coach />}{tab === 'einstellungen' && <Einstellungen />}
    </main>
    <nav className="tabbar" aria-label="Hauptnavigation">{TABS.map(t => <button key={t.id} className={cx('tab', tab === t.id && 'on')} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go('/' + t.id)}><t.icon />{t.label}</button>)}</nav>
  </div>;
}

export function App() {
  const [ready, setReady] = useState(false); const [err, setErr] = useState('');
  useEffect(() => { ensureSeeded(dateKey()).then(() => { setReady(true); requestPersistence(); }).catch(e => setErr(String(e?.message ?? e))); }, []);
  if (err) return <div className="boot"><LogoMark size={56} /><h1 className="h2">Speicher nicht verfügbar</h1><p className="muted small">Die lokale Datenbank konnte nicht geöffnet werden. Im privaten Modus von Safari ist sie oft gesperrt. Öffne AUFBAU im normalen Modus oder als Home-Bildschirm-App.</p><p className="tiny faint">{err}</p></div>;
  if (!ready) return <div className="boot"><div className="pulse"><LogoMark size={56} /></div></div>;
  return <ToastProvider><DataProvider><Theme /><UIProvider><Jobs /><Reminders /><Shell /></UIProvider></DataProvider></ToastProvider>;
}
