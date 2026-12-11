/** Speichert alles lokal im Browser (localStorage). Keine Konten, kein Server. */
import { useSyncExternalStore } from 'react';
import { AppState, emptyState } from './model';

const KEY = 'aufbau-v2';
let state: AppState = load();
const listeners = new Set<() => void>();

function load(): AppState {
  try { const s = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null; if (s) { const p = JSON.parse(s); if (p?.version === 1) return p; } } catch { /* beschädigt → leer starten */ }
  return emptyState();
}
export const getState = () => state;
export function setState(next: AppState | ((s: AppState) => AppState)) {
  state = typeof next === 'function' ? next(state) : next;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* Speicher voll oder gesperrt */ }
  listeners.forEach(l => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };
export const useStore = () => useSyncExternalStore(subscribe, getState, getState);

if (typeof window !== 'undefined') window.addEventListener('storage', e => { if (e.key === KEY) { state = load(); listeners.forEach(l => l()); } });
