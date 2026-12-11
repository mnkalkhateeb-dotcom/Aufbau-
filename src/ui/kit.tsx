import { ReactNode, useEffect, useId, useLayoutEffect, useRef, useState, createContext, useContext, useCallback, CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Minus, Plus, X } from 'lucide-react';
import { fmt, parseNum, clamp } from '../lib/units';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

/* ── Toasts ── */
interface ToastItem { id: number; text: string; action?: { label: string; run: () => void } }
const ToastCtx = createContext<(t: string, a?: ToastItem['action']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((text: string, action?: ToastItem['action']) => {
    const id = Date.now() + Math.random(); setItems(x => [...x.slice(-2), { id, text, action }]);
    setTimeout(() => setItems(x => x.filter(i => i.id !== id)), action ? 6500 : 3200);
  }, []);
  return <ToastCtx.Provider value={push}>{children}<div className="toasts" role="status" aria-live="polite">{items.map(t => <div className="toast" key={t.id}><span>{t.text}</span>{t.action && <button onClick={() => { t.action!.run(); setItems(x => x.filter(i => i.id !== t.id)); }}>{t.action.label}</button>}</div>)}</div></ToastCtx.Provider>;
}

/* ── Sheet ── */
export function Sheet({ open, onClose, title, children, footer, full, right }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; full?: boolean; right?: ReactNode }) {
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); document.addEventListener('keydown', k); const prev = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.removeEventListener('keydown', k); document.body.style.overflow = prev; }; }, [open, onClose]);
  if (!open) return null;
  return createPortal(<>
    <div className="backdrop" onClick={onClose} />
    <div className={cx('sheet', full && 'full')} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
      <div className="grab" />
      <div className="sheet-head"><h2 className="h2 grow">{title}</h2>{right}<button className="iconbtn plain" onClick={onClose} aria-label="Schließen"><X /></button></div>
      <div className="sheet-body">{children}</div>
      {footer && <div className="sheet-foot">{footer}</div>}
    </div></>, document.body);
}

/* ── Zahlenfeld mit deutschem Dezimalkomma ── */
export function NumField({ value, onChange, step = 1, min = 0, max = 100000, decimals = 0, unit, placeholder, small, label, autoFocus, bigStep }: { value: number | null | undefined; onChange: (v: number | null) => void; step?: number; min?: number; max?: number; decimals?: number; unit?: string; placeholder?: string; small?: boolean; label?: string; autoFocus?: boolean; bigStep?: number }) {
  const [text, setText] = useState(value == null ? '' : fmtPlain(value, decimals)); const focused = useRef(false); const id = useId();
  useEffect(() => { if (!focused.current) setText(value == null ? '' : fmtPlain(value, decimals)); }, [value, decimals]);
  const commit = (s: string) => { const n = parseNum(s); if (n === null) { onChange(null); return; } onChange(clamp(round(n, decimals), min, max)); };
  const bump = (dir: 1 | -1) => { const base = value ?? 0; const n = clamp(round(base + dir * step, decimals), min, max); setText(fmtPlain(n, decimals)); onChange(n); if (navigator.vibrate) try { navigator.vibrate(6); } catch { /* */ } };
  void bigStep;
  return <div className="field">{label && <label htmlFor={id}>{label}</label>}
    <div className={cx('numfield', small && 'sm')}>
      <button type="button" className="stp" onClick={() => bump(-1)} aria-label="Verringern"><Minus /></button>
      <input id={id} inputMode="decimal" autoFocus={autoFocus} enterKeyHint="done" value={text} placeholder={placeholder} onFocus={e => { focused.current = true; e.target.select(); }}
        onChange={e => { const v = e.target.value.replace(/[^0-9.,]/g, ''); setText(v); const n = parseNum(v); if (n !== null && n >= min && n <= max) onChange(round(n, Math.max(decimals, 2))); else if (v === '') onChange(null); }}
        onBlur={() => { focused.current = false; commit(text); setText(value == null ? text : fmtPlain(clamp(round(parseNum(text) ?? value, decimals), min, max), decimals)); }} />
      {unit && <span className="unit">{unit}</span>}
      <button type="button" className="stp" onClick={() => bump(1)} aria-label="Erhöhen"><Plus /></button>
    </div></div>;
}
const round = (n: number, d: number) => { const f = 10 ** d; return Math.round((n + Number.EPSILON) * f) / f; };
const fmtPlain = (n: number, d: number) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: d, useGrouping: false }).format(n);
export function TextField({ label, value, onChange, placeholder, type = 'text', multiline }: { label?: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; multiline?: boolean }) {
  const id = useId();
  return <div className="field">{label && <label htmlFor={id}>{label}</label>}{multiline ? <textarea id={id} className="textarea" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} /> : <input id={id} className="input" type={type} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} />}</div>;
}
export function Seg<T extends string | number>({ value, options, onChange, scroll }: { value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void; scroll?: boolean }) {
  return <div className={cx('seg', scroll && 'scroll-x')} role="tablist">{options.map(o => <button key={String(o.v)} role="tab" aria-selected={o.v === value} className={cx(o.v === value && 'on')} onClick={() => onChange(o.v)}>{o.label}</button>)}</div>;
}
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button role="switch" aria-checked={on} aria-label={label} className={cx('switch', on && 'on')} onClick={() => onChange(!on)} />;
}
export function Scale({ value, onChange, labels }: { value?: number; onChange: (v: number | undefined) => void; labels?: [string, string] }) {
  return <div className="scale">{[1, 2, 3, 4, 5].map(n => <button key={n} className={cx(value === n && 'on')} onClick={() => onChange(value === n ? undefined : n)} aria-pressed={value === n}>{n}<small>{n === 1 ? labels?.[0] ?? '' : n === 5 ? labels?.[1] ?? '' : ''}</small></button>)}</div>;
}
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <div className="field"><label>{label}</label>{children}{hint && <span className="tiny faint">{hint}</span>}</div>;
}
export function Card({ children, className, onClick, style }: { children: ReactNode; className?: string; onClick?: () => void; style?: CSSProperties }) {
  return <div className={cx('card', onClick && 'tap', className)} onClick={onClick} style={style} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onKeyDown={onClick ? e => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}>{children}</div>;
}
export function CardTitle({ icon, children, right }: { icon?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return <div className="card-title"><span className="eyebrow">{icon}{children}</span>{right}</div>;
}
export function Pill({ tone, children, icon }: { tone?: 'good' | 'warn' | 'bad' | 'info' | 'gold'; children: ReactNode; icon?: ReactNode }) { return <span className={cx('pill', tone)}>{icon}{children}</span>; }
export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return <div className="empty"><div className="badge">{icon}</div><h3 className="h3">{title}</h3><p>{text}</p>{action}</div>;
}
export function Bar({ value, max, over, thick, color }: { value: number; max: number; over?: boolean; thick?: boolean; color?: string }) {
  const p = max > 0 ? clamp(value / max, 0, 1) : 0;
  return <div className={cx('bar', thick && 'thick', over && 'over')} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={Math.round(max)}><i style={{ width: `${p * 100}%`, background: color }} /></div>;
}
export function Ring({ value, max, size = 120, stroke = 11, color = 'var(--accent)', children }: { value: number; max: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = max > 0 ? clamp(value / max, 0, 1) : 0;
  const [shown, setShown] = useState(0); useLayoutEffect(() => { const t = requestAnimationFrame(() => setShown(p)); return () => cancelAnimationFrame(t); }, [p]);
  return <div className="ring" style={{ width: size, height: size }}><svg width={size} height={size}><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--s3)" strokeWidth={stroke} /><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - shown)} /></svg><div className="ctr">{children}</div></div>;
}
export function Confirm({ open, title, text, confirmLabel = 'Bestätigen', danger, onConfirm, onClose }: { open: boolean; title: string; text: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} title={title} footer={<><button className="btn secondary grow" onClick={onClose}>Abbrechen</button><button className={cx('btn grow', danger && 'danger')} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button></>}><p className="muted">{text}</p></Sheet>;
}
export function PageHead({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: ReactNode }) {
  return <div className="spread page-head"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1 className="h1">{title}</h1></div>{right}</div>;
}
