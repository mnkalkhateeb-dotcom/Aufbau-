let ctx: AudioContext | null = null;
/** iOS verlangt eine Nutzergeste, bevor Ton erlaubt ist – daher beim ersten Antippen "entsperren". */
export function unlockAudio() { try { if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)(); if (ctx.state === 'suspended') void ctx.resume(); } catch { /* */ } }
export function beep(times = 3) {
  try { unlockAudio(); if (!ctx) return; const t0 = ctx.currentTime;
    for (let i = 0; i < times; i++) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = i === times - 1 ? 988 : 784; g.gain.setValueAtTime(0.0001, t0 + i * 0.22); g.gain.exponentialRampToValueAtTime(0.35, t0 + i * 0.22 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.22 + 0.18); o.connect(g).connect(ctx.destination); o.start(t0 + i * 0.22); o.stop(t0 + i * 0.22 + 0.2); }
  } catch { /* */ }
}
export function buzz(pattern: number | number[] = [200, 80, 200]) { try { navigator.vibrate?.(pattern); } catch { /* */ } }
let lock: any = null;
export async function keepAwake(on: boolean) {
  try { if (on) { if (!lock && 'wakeLock' in navigator) { lock = await (navigator as any).wakeLock.request('screen'); lock.addEventListener?.('release', () => { lock = null; }); } } else if (lock) { await lock.release(); lock = null; } } catch { lock = null; }
}
