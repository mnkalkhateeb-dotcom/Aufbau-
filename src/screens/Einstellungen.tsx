import { useRef, useState } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { getState, setState, useStore } from '../data/store';
import { dateKey, emptyState, parseBackup } from '../data/model';
import { Card, CardTitle, Confirm, PageHead, useToast } from '../ui/kit';

export function Einstellungen() {
  const s = useStore(); const toast = useToast(); const file = useRef<HTMLInputElement>(null); const [wipe, setWipe] = useState(false);

  const exportJson = async () => {
    const name = `aufbau-sicherung-${dateKey()}.json`;
    const blob = new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' });
    const f = new File([blob], name, { type: 'application/json' });
    try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'AUFBAU-Sicherung' }); return; } } catch { /* abgebrochen → Download */ }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const importJson = async (f?: File) => {
    if (!f) return;
    try { setState(parseBackup(await f.text())); toast('Sicherung wiederhergestellt'); } catch (e) { toast(e instanceof Error ? e.message : 'Import fehlgeschlagen'); }
    if (file.current) file.current.value = '';
  };

  return <div className="page">
    <PageHead eyebrow="Einstellungen" title="Daten" />
    <Card>
      <CardTitle>Sichern</CardTitle>
      <p className="small muted" style={{ marginBottom: 12 }}>Alles liegt nur auf diesem Gerät ({s.days.length} Trainingstage, {s.workouts.length} eingetragene Trainings). Safari kann Daten löschen, wenn du die App lange nicht öffnest. Sichere deshalb ab und zu, z. B. in „Dateien“ oder iCloud Drive.</p>
      <div className="stack-sm">
        <button className="btn block" onClick={exportJson}><Download />Sicherung speichern</button>
        <button className="btn secondary block" onClick={() => file.current?.click()}><Upload />Sicherung laden</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => importJson(e.target.files?.[0])} />
      </div>
    </Card>
    <Card>
      <CardTitle>Zurücksetzen</CardTitle>
      <button className="btn danger block" onClick={() => setWipe(true)}><Trash2 />Alle Daten löschen</button>
    </Card>
    <Confirm open={wipe} danger title="Wirklich alles löschen?" text="Plan und alle eingetragenen Trainings werden von diesem Gerät gelöscht. Das lässt sich nur mit einer Sicherung rückgängig machen." confirmLabel="Alles löschen" onConfirm={() => setState(emptyState())} onClose={() => setWipe(false)} />
  </div>;
}
