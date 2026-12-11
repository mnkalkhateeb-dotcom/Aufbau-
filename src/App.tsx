import { useEffect, useRef } from 'react';
import { ClipboardList, Dumbbell, LineChart, Settings as Cog, Utensils } from 'lucide-react';
import { go, useRoute } from './hooks/useRoute';
import { ToastProvider, cx } from './ui/kit';
import { LogoMark } from './ui/Logo';
import { Training } from './screens/Training';
import { Plan } from './screens/Plan';
import { Verlauf } from './screens/Verlauf';
import { Einstellungen } from './screens/Einstellungen';
import { Ernaehrung } from './screens/Ernaehrung';

const TABS = [
  { id: 'training', label: 'Training', icon: Dumbbell },
  { id: 'plan', label: 'Plan', icon: ClipboardList },
  { id: 'verlauf', label: 'Verlauf', icon: LineChart },
  { id: 'ernaehrung', label: 'Ernährung', icon: Utensils },
] as const;

function Shell() {
  const r = useRoute(); const [sec = 'training'] = r.path; const scroller = useRef<HTMLDivElement>(null);
  const tab = TABS.some(t => t.id === sec) || sec === 'einstellungen' ? sec : 'training';
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [tab]);
  return <div className="app">
    <header className="topbar"><button className="brand" onClick={() => go('/training')} aria-label="Zum Training"><LogoMark size={26} />AUFBAU</button>
      <button className={cx('iconbtn', tab === 'einstellungen' && 'on')} aria-label="Einstellungen" onClick={() => go(tab === 'einstellungen' ? '/training' : '/einstellungen')}><Cog /></button></header>
    <main className="scroll" ref={scroller}>
      {tab === 'training' && <Training />}{tab === 'plan' && <Plan />}{tab === 'verlauf' && <Verlauf />}{tab === 'ernaehrung' && <Ernaehrung />}{tab === 'einstellungen' && <Einstellungen />}
    </main>
    <nav className="tabbar four" aria-label="Hauptnavigation">{TABS.map(t => <button key={t.id} className={cx('tab', tab === t.id && 'on')} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go('/' + t.id)}><t.icon />{t.label}</button>)}</nav>
  </div>;
}

export function App() {
  useEffect(() => { document.documentElement.dataset.theme = 'dark'; navigator.storage?.persist?.().catch(() => {}); }, []);
  return <ToastProvider><Shell /></ToastProvider>;
}
