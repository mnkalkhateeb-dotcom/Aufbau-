import { useEffect, useState } from 'react';
export function parseHash(): { path: string[]; anchor: string } {
  const raw = location.hash.replace(/^#\/?/, ''); const [p, a = ''] = raw.split('#');
  return { path: p.split('/').filter(Boolean), anchor: a };
}
export function useRoute() {
  const [r, setR] = useState(parseHash());
  useEffect(() => { const f = () => setR(parseHash()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return r;
}
export const go = (path: string) => { const p = path.startsWith('/') ? path : '/' + path; if (location.hash !== '#' + p) location.hash = p; };
