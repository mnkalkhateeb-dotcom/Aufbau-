# AUFBAU – Trainingsplan & Progressive Overload (PWA)

Schlanke Trainings-App fürs iPhone: **Plan selbst erstellen, Gewichte eintragen, Vorschlag fürs nächste Training.** Offline, ohne Konto, alle Daten bleiben auf dem Gerät.

Live: <https://mnkalkhateeb-dotcom.github.io/Aufbau-/>

**Stack:** React · TypeScript · Vite · vite-plugin-pwa (Service Worker) · Vitest. Daten in `localStorage`.

```bash
npm install
npm run dev        # Entwicklung
npm test           # Tests
npm run build      # Typprüfung + Produktions-Build → dist/
```

Bedienung und Erklärung der Vorschläge: **[ANLEITUNG.md](ANLEITUNG.md)**.

## Struktur
```
src/data     Datenmodell, Speicher, Aktionen (Plan bearbeiten, Sätze eintragen)
src/lib      overload.ts: Vorschlag (Doppelprogression) und 4-Wochen-Prognose
src/screens  Training, Plan, Verlauf, Einstellungen (Sicherung)
src/ui       Bausteine (Karten, Zahlenfelder, Sheets)
tests        Vitest
```
