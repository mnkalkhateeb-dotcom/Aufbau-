import { useEffect, useState } from 'react';
import { db } from '../data/db';
/** Zeigt ein lokal gespeichertes Foto (Blob aus IndexedDB). */
export function usePhotoUrl(id?: string) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { let u: string | null = null; let alive = true; if (!id) { setUrl(null); return; } db.photos.get(id).then(p => { if (alive && p) { u = URL.createObjectURL(p.blob); setUrl(u); } }); return () => { alive = false; if (u) URL.revokeObjectURL(u); }; }, [id]);
  return url;
}
export function PhotoImg({ id, alt = 'Foto' }: { id: string; alt?: string }) { const u = usePhotoUrl(id); return u ? <img src={u} alt={alt} /> : <div className="skeleton" style={{ height: 230 }} />; }
/** Bild verkleinern (max. Kantenlänge) und als JPEG speichern – spart Speicher auf dem Gerät. */
export async function shrinkImage(file: File, max = 1600, q = 0.85): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions).catch(() => createImageBitmap(file));
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)); const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height); return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Bild konnte nicht verarbeitet werden'))), 'image/jpeg', q));
}
