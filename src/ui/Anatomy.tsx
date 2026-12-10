import { MuscleId } from '../data/types';
import { muscleLabel } from '../data/exercises';

/** Stilisierte anatomische Körperansicht (vorne/hinten). Pfade für die rechte Bildhälfte, links gespiegelt. */
const BASE = [
  'M93 42 L93 58 Q100 63 107 58 L107 42 Z',
  'M100 60 Q120 58 140 64 Q152 68 153 80 Q151 100 147 118 Q142 140 140 162 Q139 180 143 198 Q122 209 100 207 Z',
  'M153 76 Q168 76 172 92 Q174 114 172 136 L157 136 Q156 112 150 96 Z',
  'M157 138 L172 138 Q177 165 180 196 Q181 204 176 209 L165 209 Q160 180 157 138 Z',
  'M166 210 L179 210 Q182 222 177 231 Q169 233 167 223 Z',
  'M101 207 Q130 207 147 209 Q153 242 149 291 L112 293 Q106 250 101 207 Z',
  'M113 295 L148 293 Q149 321 144 346 Q140 376 138 397 L120 397 Q118 362 114 331 Z',
  'M118 397 L139 397 Q143 409 139 415 L114 415 Z',
];
type MP = { id: MuscleId; d: string };
const FRONT: MP[] = [
  { id: 'upperBack', d: 'M104 60 L136 65 Q146 69 149 76 L130 77 Q113 71 104 66 Z' },
  { id: 'frontDelt', d: 'M146 78 Q154 74 161 80 L157 101 Q150 95 146 86 Z' },
  { id: 'sideDelt', d: 'M161 80 Q169 85 169 97 Q168 105 164 109 L157 101 Z' },
  { id: 'chest', d: 'M101 79 Q123 74 146 81 Q151 100 142 118 Q122 125 101 119 Z' },
  { id: 'biceps', d: 'M157 103 Q167 106 169 121 Q169 132 165 137 L156 137 Q153 120 157 103 Z' },
  { id: 'forearms', d: 'M158 140 L171 140 Q176 164 178 192 L168 194 Q162 168 158 140 Z' },
  { id: 'abs', d: 'M101 123 L119 123 Q123 142 121 170 Q119 188 117 199 L101 201 Z' },
  { id: 'abs', d: 'M122 125 Q136 131 140 152 Q139 173 134 190 L123 196 Q126 170 124 142 Z' },
  { id: 'adductors', d: 'M101 209 Q110 211 113 228 Q115 252 114 276 L108 271 Q102 246 101 209 Z' },
  { id: 'quads', d: 'M116 213 Q132 210 146 214 Q151 250 147 287 L116 289 Q114 252 116 213 Z' },
  { id: 'calves', d: 'M117 300 L145 298 Q145 326 141 347 Q139 361 137 373 L123 373 Q121 341 117 300 Z' },
];
const BACK: MP[] = [
  { id: 'upperBack', d: 'M100 58 Q121 60 141 68 Q147 74 149 80 Q135 90 123 108 L100 128 Z' },
  { id: 'rearDelt', d: 'M148 77 Q160 74 167 85 Q169 97 164 105 Q154 99 148 91 Z' },
  { id: 'lats', d: 'M148 98 Q146 119 139 153 Q133 169 125 173 L112 151 Q123 132 125 110 Q139 106 148 98 Z' },
  { id: 'lowerBack', d: 'M101 131 L116 139 Q122 160 122 178 L101 187 Z' },
  { id: 'triceps', d: 'M156 101 Q166 103 169 119 Q170 131 166 137 L157 137 Q154 119 156 101 Z' },
  { id: 'forearms', d: 'M158 140 L171 140 Q176 164 178 192 L168 194 Q162 168 158 140 Z' },
  { id: 'glutes', d: 'M101 191 Q124 187 147 201 Q151 221 141 237 Q121 245 101 239 Z' },
  { id: 'hamstrings', d: 'M103 243 Q124 245 145 239 Q151 263 147 288 L115 290 Q109 268 103 243 Z' },
  { id: 'calves', d: 'M117 297 Q133 293 146 299 Q149 323 143 343 Q139 357 135 373 L123 373 Q119 341 117 297 Z' },
];
export const BACK_ONLY: MuscleId[] = ['lats', 'lowerBack', 'rearDelt', 'triceps', 'glutes', 'hamstrings'];

function Half({ list, paint, sel, onSelect }: { list: MP[]; paint: (id: MuscleId) => string; sel?: MuscleId | null; onSelect?: (id: MuscleId) => void }) {
  return <>{BASE.map((d, i) => <path key={'b' + i} d={d} fill="var(--muscle-0)" />)}
    {list.map((m, i) => <path key={i} className={`m${sel === m.id ? ' sel' : ''}`} d={m.d} fill={paint(m.id)} onClick={() => onSelect?.(m.id)} role={onSelect ? 'button' : undefined} aria-label={muscleLabel(m.id)} tabIndex={onSelect ? 0 : undefined} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && onSelect?.(m.id)}><title>{muscleLabel(m.id)}</title></path>)}</>;
}
function Figure({ view, paint, sel, onSelect }: { view: 'front' | 'back'; paint: (id: MuscleId) => string; sel?: MuscleId | null; onSelect?: (id: MuscleId) => void }) {
  const list = view === 'front' ? FRONT : BACK;
  return <svg viewBox="0 0 200 420" role="img" aria-label={view === 'front' ? 'Körper von vorne' : 'Körper von hinten'}>
    <ellipse cx="100" cy="26" rx="14.5" ry="18" fill="var(--muscle-0)" />
    <Half list={list} paint={paint} sel={sel} onSelect={onSelect} />
    <g transform="translate(200 0) scale(-1 1)"><Half list={list} paint={paint} sel={sel} onSelect={onSelect} /></g>
    <path d="M100 124 V200 M101 140 H119 M101 156 H119 M101 172 H119" stroke="var(--bg)" strokeWidth="1" opacity={view === 'front' ? .5 : 0} fill="none" />
    {view === 'back' && <path d="M100 62 V190" stroke="var(--bg)" strokeWidth="1" opacity=".45" />}
    <text x="100" y="418" fontSize="0" />
  </svg>;
}
export function BodyPair({ paint, sel, onSelect }: { paint: (id: MuscleId) => string; sel?: MuscleId | null; onSelect?: (id: MuscleId) => void }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
    <div className="body-fig"><Figure view="front" paint={paint} sel={sel} onSelect={onSelect} /><div className="center tiny faint" style={{ marginTop: 2 }}>Vorne</div></div>
    <div className="body-fig"><Figure view="back" paint={paint} sel={sel} onSelect={onSelect} /><div className="center tiny faint" style={{ marginTop: 2 }}>Hinten</div></div>
  </div>;
}
/** Kompakte Einzelansicht für Übungen: Zielmuskeln hervorgehoben (primär kräftig, sekundär gedämpft). */
export function MiniBody({ primary, secondary, height = 120 }: { primary: MuscleId[]; secondary: MuscleId[]; height?: number }) {
  const back = primary.filter(m => BACK_ONLY.includes(m)).length > primary.length / 2 || (primary.every(m => m === 'upperBack' || m === 'calves') && primary.includes('upperBack'));
  const paint = (id: MuscleId) => primary.includes(id) ? 'var(--accent)' : secondary.includes(id) ? 'color-mix(in srgb,var(--accent) 38%,var(--muscle-0))' : 'var(--muscle-0)';
  return <div style={{ height, width: height * 0.5 }} aria-label={`Zielmuskulatur: ${primary.map(muscleLabel).join(', ')}`}><Figure view={back ? 'back' : 'front'} paint={paint} /></div>;
}
