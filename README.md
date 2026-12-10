# AUFBAU – persönlicher Muskelaufbau-Coach (PWA)

Training planen und protokollieren, Ernährung tracken, Fortschritt auswerten, regelbasiert gecoacht werden – offline, privat, auf dem iPhone installierbar. Komplett deutsch, Dezimalkomma, Dark/Light.

**Stack:** React 18 · TypeScript (strict) · Vite · IndexedDB (Dexie) · vite-plugin-pwa (Service Worker) · Vitest.

```bash
npm install
npm run dev        # Entwicklung
npm test           # 111 automatisierte Tests
npm run build      # Typprüfung + Produktions-Build → dist/
npm run preview    # Build lokal ansehen
```

Installation auf dem iPhone, Bedienung und Erklärung der Regeln: **[ANLEITUNG.md](ANLEITUNG.md)**.
Funktionsumfang, Testergebnisse und bekannte Grenzen: **[docs/FUNKTIONEN.md](docs/FUNKTIONEN.md)**.

## Struktur
```
src/data   Typen, Dexie-DB, Seed (FITINN-Plan), Dienste (alle Schreibzugriffe)
src/lib    reine Logik: Trends, Kalorien-Anpassung, Progression, Periodisierung, Coach, Berichte, Export …
src/ui     Designsystem-Bausteine, Charts, Anatomie, Geräte-Illustrationen
src/screens Heute, Training, Session, Ernährung, Fortschritt, Coach, Einstellungen, Onboarding
tests      Vitest (Logik + Datenebene mit fake-indexeddb)
scripts    QA-Skripte (Playwright): qa.cjs, qa-demo.cjs, qa-themes.cjs, e2e.cjs, make-icons.cjs
docs       Screenshots, demo-backup.json (nur Demo/Test, nicht Teil der App)
```
