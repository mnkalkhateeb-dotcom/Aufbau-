import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { fmt } from '../lib/units';
import { fmtDateShort, keyToUtc, utcToKey } from '../lib/dates';

export function useWidth<T extends HTMLElement>(): [React.RefObject<T>, number] {
  const ref = useRef<T>(null); const [w, setW] = useState(340);
  useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width)))); ro.observe(el); setW(Math.max(200, el.clientWidth || 340)); return () => ro.disconnect(); }, []);
  return [ref as React.RefObject<T>, w];
}
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!(max > min)) { max = min + 1; }
  const raw = (max - min) / count; const mag = 10 ** Math.floor(Math.log10(raw)); const n = raw / mag;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  const out: number[] = []; for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}
export interface Pt { x: number; y: number }   // x = Tag als UTC-ms
export interface Series { id: string; label: string; color: string; points: Pt[]; kind?: 'line' | 'dots' | 'area'; dashed?: boolean; width?: number; hideInTip?: boolean }
export const dayX = (k: string) => keyToUtc(k);

export function LineChart({ series, height = 210, yDomain, band, refLines, yFmt = (v: number) => fmt(v, 1), unit = '', xDomain, yTicks = 4, legend = true, ariaLabel }: {
  series: Series[]; height?: number; yDomain?: [number, number]; band?: { from: number; to: number; label: string }; refLines?: { y: number; label: string; color?: string }[];
  yFmt?: (v: number) => string; unit?: string; xDomain?: [number, number]; yTicks?: number; legend?: boolean; ariaLabel?: string;
}) {
  const [ref, W] = useWidth<HTMLDivElement>(); const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 40, r: 12, t: 12, b: 24 }; const iw = W - pad.l - pad.r, ih = height - pad.t - pad.b;
  const all = series.flatMap(s => s.points);
  const xs = all.map(p => p.x); const [x0, x1] = xDomain ?? (xs.length ? [Math.min(...xs), Math.max(...xs)] : [0, 1]);
  const ys = [...all.map(p => p.y), ...(band ? [band.from, band.to] : []), ...(refLines?.map(r => r.y) ?? [])];
  let [y0, y1] = yDomain ?? (ys.length ? [Math.min(...ys), Math.max(...ys)] : [0, 1]);
  if (!yDomain) { const padY = Math.max(0.3, (y1 - y0) * 0.12); y0 -= padY; y1 += padY; }
  const X = (x: number) => pad.l + (x1 === x0 ? iw / 2 : ((x - x0) / (x1 - x0)) * iw), Y = (y: number) => pad.t + ih - ((y - y0) / (y1 - y0 || 1)) * ih;
  const ticks = useMemo(() => niceTicks(y0, y1, yTicks), [y0, y1, yTicks]);
  const dayMs = 86400000; const span = (x1 - x0) / dayMs; const xt = useMemo(() => { const n = W < 380 ? 4 : 6; const out: number[] = []; for (let i = 0; i < n; i++) out.push(x0 + ((x1 - x0) * i) / (n - 1)); return out; }, [x0, x1, W]);
  const path = (pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  const smooth = (pts: Pt[]) => { if (pts.length < 3) return path(pts); let d = `M${X(pts[0].x)},${Y(pts[0].y)}`; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2; const c = 0.18; d += `C${X(p1.x) + (X(p2.x) - X(p0.x)) * c},${Y(p1.y) + (Y(p2.y) - Y(p0.y)) * c} ${X(p2.x) - (X(p3.x) - X(p1.x)) * c},${Y(p2.y) - (Y(p3.y) - Y(p1.y)) * c} ${X(p2.x)},${Y(p2.y)}`; } return d; };
  const xsAll = useMemo(() => [...new Set(all.map(p => p.x))].sort((a, b) => a - b), [series]);
  const onMove = (e: React.PointerEvent) => { const r = (e.currentTarget as SVGElement).getBoundingClientRect(); const px = e.clientX - r.left; const xv = x0 + ((px - pad.l) / iw) * (x1 - x0); let best = xsAll[0], bd = Infinity; for (const x of xsAll) { const dd = Math.abs(x - xv); if (dd < bd) { bd = dd; best = x; } } if (best !== undefined) setHover(best); };
  const tipItems = hover === null ? [] : series.filter(s => !s.hideInTip).map(s => ({ s, p: s.points.find(p => p.x === hover) })).filter(t => t.p);
  const empty = all.length === 0;
  return <div className="stack-sm"><div className="chart" ref={ref} style={{ height }}>
    <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} role="img" aria-label={ariaLabel ?? 'Diagramm'} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={e => e.pointerType === 'mouse' && setHover(null)} style={{ touchAction: 'pan-y' }}>
      <g className="grid axis">{ticks.map(t => <g key={t}><line x1={pad.l} x2={W - pad.r} y1={Y(t)} y2={Y(t)} /><text x={pad.l - 8} y={Y(t) + 4} textAnchor="end">{yFmt(t)}</text></g>)}</g>
      {band && <g><rect x={pad.l} width={iw} y={Y(band.to)} height={Math.max(0, Y(band.from) - Y(band.to))} fill="var(--accent)" opacity=".1" /><text x={W - pad.r - 4} y={Y(band.to) + 12} textAnchor="end" fontSize="10.5" fontWeight="600" fill="var(--accent)" opacity=".9">{band.label}</text></g>}
      {refLines?.map(r => <g key={r.label}><line x1={pad.l} x2={W - pad.r} y1={Y(r.y)} y2={Y(r.y)} stroke={r.color ?? 'var(--tx-3)'} strokeDasharray="4 4" strokeWidth="1.3" /><text x={pad.l + 4} y={Y(r.y) - 5} fontSize="10.5" fontWeight="600" fill={r.color ?? 'var(--tx-3)'}>{r.label}</text></g>)}
      <g className="axis">{xt.map((x, i) => <text key={i} x={X(x)} y={height - 5} textAnchor={i === 0 ? 'start' : i === xt.length - 1 ? 'end' : 'middle'}>{fmtDateShort(utcToKey(x))}</text>)}</g>
      {series.map(s => { const pts = [...s.points].sort((a, b) => a.x - b.x); if (!pts.length) return null; return <g key={s.id}>
        {s.kind === 'area' && pts.length > 1 && <path d={`${smooth(pts)}L${X(pts[pts.length - 1].x)},${Y(y0)}L${X(pts[0].x)},${Y(y0)}Z`} fill={s.color} opacity=".12" />}
        {s.kind !== 'dots' && pts.length > 1 && <path d={smooth(pts)} fill="none" stroke={s.color} strokeWidth={s.width ?? 2.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={s.dashed ? '5 5' : undefined} className="draw" />}
        {(s.kind === 'dots' || pts.length === 1 || (s.kind !== 'line' && s.kind !== 'area' && pts.length < 60)) && pts.map(p => <circle key={p.x} cx={X(p.x)} cy={Y(p.y)} r={s.kind === 'dots' ? 3.4 : 3} fill={s.color} stroke="var(--s1)" strokeWidth="1.5" opacity={s.kind === 'dots' ? 0.85 : 1} />)}
      </g>; })}
      {hover !== null && <g><line x1={X(hover)} x2={X(hover)} y1={pad.t} y2={pad.t + ih} stroke="var(--tx-3)" strokeWidth="1" strokeDasharray="3 3" />{tipItems.map(t => <circle key={t.s.id} cx={X(hover)} cy={Y(t.p!.y)} r="5.2" fill={t.s.color} stroke="var(--s1)" strokeWidth="2.5" />)}</g>}
      {empty && <text x={W / 2} y={height / 2} textAnchor="middle" fill="var(--tx-3)" fontSize="14">Noch keine Daten im Zeitraum</text>}
    </svg>
    {hover !== null && tipItems.length > 0 && <div className="tip" style={{ left: Math.min(Math.max(X(hover), 70), W - 70), top: Math.max(30, Y(Math.max(...tipItems.map(t => t.p!.y)))) }}><div className="d">{fmtDateShort(utcToKey(hover))}</div>{tipItems.map(t => <div key={t.s.id} style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><i style={{ width: 8, height: 8, borderRadius: 3, background: t.s.color, display: 'inline-block' }} />{t.s.label}</span><b>{yFmt(t.p!.y)}{unit}</b></div>)}</div>}
  </div>
  {legend && series.filter(s => s.points.length).length > 1 && <div className="legend">{series.filter(s => s.points.length).map(s => <span key={s.id}><i style={{ background: s.color }} />{s.label}</span>)}</div>}
  </div>;
}

export interface Bar { label: string; sub?: string; value: number | null; color?: string; tip?: ReactNode }
export function BarChart({ bars, height = 170, target, unit = '', yFmt = (v: number) => fmt(v, 0), max, ariaLabel, targetLabel }: { bars: Bar[]; height?: number; target?: number; unit?: string; yFmt?: (v: number) => string; max?: number; ariaLabel?: string; targetLabel?: string }) {
  const [ref, W] = useWidth<HTMLDivElement>(); const [sel, setSel] = useState<number | null>(null);
  const pad = { l: 38, r: 8, t: 24, b: 22 }; const iw = W - pad.l - pad.r, ih = height - pad.t - pad.b;
  const vals = bars.map(b => b.value ?? 0); const top = Math.max(max ?? 0, target ?? 0, ...vals) * 1.12 || 1; const ticks = niceTicks(0, top, 3);
  const Y = (v: number) => pad.t + ih - (v / (ticks[ticks.length - 1] || top)) * ih; const bw = iw / Math.max(1, bars.length); const gap = Math.min(4, bw * 0.2); const w = Math.max(2, bw - gap);
  const labelEvery = Math.ceil(bars.length / Math.max(1, Math.floor(iw / 44)));
  return <div className="chart" ref={ref} style={{ height }}>
    <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} role="img" aria-label={ariaLabel ?? 'Balkendiagramm'} style={{ touchAction: 'pan-y' }}>
      <g className="grid axis">{ticks.map(t => <g key={t}><line x1={pad.l} x2={W - pad.r} y1={Y(t)} y2={Y(t)} /><text x={pad.l - 7} y={Y(t) + 4} textAnchor="end">{yFmt(t)}</text></g>)}</g>
      {bars.map((b, i) => { const x = pad.l + i * bw + gap / 2; const h = b.value ? Math.max(2, Y(0) - Y(b.value)) : 0; const r = Math.min(4, w / 2);
        return <g key={i} onPointerDown={() => setSel(i === sel ? null : i)} onPointerEnter={e => e.pointerType === 'mouse' && setSel(i)} onPointerLeave={e => e.pointerType === 'mouse' && setSel(null)}>
          <rect x={pad.l + i * bw} y={pad.t} width={bw} height={ih} fill="transparent" />
          {b.value !== null && b.value > 0 ? <path d={`M${x},${Y(0)}V${Y(0) - h + r}Q${x},${Y(0) - h} ${x + r},${Y(0) - h}H${x + w - r}Q${x + w},${Y(0) - h} ${x + w},${Y(0) - h + r}V${Y(0)}Z`} fill={b.color ?? 'var(--accent)'} opacity={sel === null || sel === i ? 1 : 0.45} /> : <rect x={x} y={Y(0) - 2} width={w} height={2} rx="1" fill="var(--s4)" />}
          {i % labelEvery === 0 && <text x={x + w / 2} y={height - 6} textAnchor="middle" fontSize="11" fontWeight="550" fill="var(--tx-3)">{b.label}</text>}
        </g>; })}
      {target !== undefined && <g><line x1={pad.l} x2={W - pad.r} y1={Y(target)} y2={Y(target)} stroke="var(--tx-2)" strokeDasharray="4 4" strokeWidth="1.3" />{targetLabel && <text x={W - pad.r} y={Y(target) - 5} textAnchor="end" fontSize="10.5" fontWeight="600" fill="var(--tx-2)">{targetLabel}</text>}</g>}
    </svg>
    {sel !== null && <div className="tip" style={{ left: Math.min(Math.max(pad.l + sel * bw + bw / 2, 60), W - 60), top: Math.max(26, Y(bars[sel].value ?? 0)) }}><div className="d">{bars[sel].sub ?? bars[sel].label}</div>{bars[sel].tip ?? <b>{bars[sel].value === null ? 'Keine Daten' : `${yFmt(bars[sel].value!)}${unit}`}</b>}</div>}
  </div>;
}
export function Sparkline({ values, width = 120, height = 36, color = 'var(--accent)' }: { values: number[]; width?: number; height?: number; color?: string }) {
  if (values.length < 2) return <svg width={width} height={height} />;
  const mn = Math.min(...values), mx = Math.max(...values), r = mx - mn || 1; const pts = values.map((v, i) => [2 + (i / (values.length - 1)) * (width - 4), 3 + (height - 6) - ((v - mn) / r) * (height - 6)]);
  return <svg width={width} height={height} aria-hidden><path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('')} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /><circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3" fill={color} /></svg>;
}
