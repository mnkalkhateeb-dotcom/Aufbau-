import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '../styles/app.css';
import { ART_KEYS, MachineArt } from '../ui/MachineArt';
import { BodyPair, MiniBody } from '../ui/Anatomy';
import { LogoMark } from '../ui/Logo';
import { EXERCISES } from '../data/exercises';
const theme = new URLSearchParams(location.search).get('theme') ?? 'dark'; document.documentElement.dataset.theme = theme;
const what = new URLSearchParams(location.search).get('what') ?? 'all';
function G() {
  return <div style={{ padding: 16, maxWidth: 760, margin: '0 auto' }} className="stack">
    <LogoMark size={64} />
    {(what === 'all' || what === 'body') && <div className="card"><BodyPair paint={id => ['chest', 'quads', 'lats', 'glutes'].includes(id) ? 'var(--heat-3)' : ['biceps', 'abs', 'hamstrings', 'triceps'].includes(id) ? 'var(--heat-2)' : ['sideDelt', 'calves', 'upperBack'].includes(id) ? 'var(--heat-1)' : 'var(--muscle-0)'} sel="chest" onSelect={() => {}} /></div>}
    {(what === 'all' || what === 'art') && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>{EXERCISES.map(e => <div key={e.id} className="art"><MachineArt art={e.art} /><div className="tiny" style={{ padding: 6 }}>{e.nameDe}</div></div>)}</div>}
    <div className="row">{EXERCISES.slice(0, 6).map(e => <MiniBody key={e.id} primary={e.primary} secondary={e.secondary} />)}</div>
  </div>;
}
createRoot(document.getElementById('root')!).render(<G />);
