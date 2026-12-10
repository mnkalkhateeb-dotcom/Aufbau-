# AUFBAU – Installation & Bedienung

AUFBAU ist eine installierbare Web-App (PWA). Alle Daten liegen **nur auf deinem Gerät** (IndexedDB). Es gibt keine Konten, kein Tracking, keine Server-Datenbank.

## 1. App bereitstellen (einmalig, ca. 5 Minuten)

Eine PWA muss über **HTTPS** erreichbar sein, damit iPhone-Safari sie installieren lässt und der Offline-Modus funktioniert. Wähle eine Variante:

**A) Netlify „Drag & Drop“ (am einfachsten)**
1. `npm install && npm run build` ausführen → Ordner `dist/` entsteht.
2. Auf <https://app.netlify.com/drop> den Ordner `dist` hineinziehen.
3. Die angezeigte `https://…netlify.app`-Adresse ist deine App.

**B) GitHub Pages (automatisch bei jedem Push) – so ist es eingerichtet**
1. Repository `mnkalkhateeb-dotcom/Aufbau-` → *Settings → Pages → Build and deployment → Source: **GitHub Actions***.
2. Der Workflow `.github/workflows/deploy.yml` testet, baut und veröffentlicht bei jedem Push auf `main` (oder manuell unter *Actions → AUFBAU veröffentlichen → Run workflow*).
3. Die App ist danach unter **<https://mnkalkhateeb-dotcom.github.io/Aufbau-/>** erreichbar.
   (Die App nutzt relative Pfade und Hash-Routing – sie läuft in jedem Unterordner.)
   Hinweis: Mit einem kostenlosen GitHub-Konto funktioniert Pages nur für **öffentliche** Repositorys.

**C) Lokal ausprobieren:** `npm run dev` (Entwicklung) oder `npm run build && npm run preview` (wie Produktion), dann `http://localhost:4173`.

## 2. Auf dem iPhone installieren
1. Adresse **in Safari** öffnen (nicht in einer anderen App).
2. **Teilen-Symbol** (Quadrat mit Pfeil) → **„Zum Home-Bildschirm“** → *Hinzufügen*.
3. AUFBAU vom Home-Bildschirm starten – die App läuft jetzt im Vollbild und **offline**.
4. Beim ersten Start: Profil bestätigen, optional erstes Gewicht eintragen.

**Wichtig für iOS**
- Benachrichtigungen funktionieren nur bei installierter App (iOS 16.4+) und nur, solange die App geöffnet oder kurz im Hintergrund ist – iOS erlaubt ohne eigenen Push-Server keine echten Hintergrund-Pushes. Für **zuverlässige Alarme**: *Einstellungen → Erinnerungen → Als Kalenderdatei exportieren (.ics)* und die Datei in Apple Kalender öffnen.
- Safari kann Daten von Webseiten nach längerer Nichtnutzung löschen. Die App bittet um dauerhaften Speicher; **trotzdem regelmäßig sichern**: *Einstellungen → Daten sichern → Vollständige Sicherung* und in „Dateien“/iCloud Drive ablegen.
- Vibration wird von iPhone-Safari nicht unterstützt; die Pausen-Erinnerung nutzt Ton und Anzeige.

## 3. Täglicher Ablauf
| Wann | Was |
|---|---|
| Morgens | **Heute → Gewicht** (nüchtern, nach dem WC) und **Check-in** (Schlaf, Erholung, Muskelkater …, überspringbar) |
| Tagsüber | **Ernährung** → *Hinzufügen*: Suche, Zuletzt, Favoriten, Rezepte (Aufbau-Shake), Schnell-Eintrag, Barcode, Foto-Schätzung. *Gestern kopieren* spart Zeit |
| Training | **Training → Training starten**. Satz eintragen → *Satz abschließen* → Pausen-Timer läuft automatisch. Pausieren, Übung ersetzen/überspringen, Sätze hinzufügen/löschen sind im Menü |
| Abends | Ernährung prüfen, *Tag vollständig dokumentiert* einschalten (nur vollständige Tage zählen für die Kalorienauswertung) |
| Sonntag | Wochenbericht im **Coach** ansehen |

## 4. Wie die Empfehlungen entstehen
- **Kalorien**: frühestens nach 14 Tagen Beobachtung, ≥ 5 Wiegungen/Woche, ausreichend dokumentierte Tage, 14 Tage Pause nach jeder Änderung. Verglichen werden 7-Tage-Schnitte (nicht Einzelwerte). Zielbereich 0,25–0,5 % Körpergewicht pro Woche. Zu jeder Empfehlung gibt es *Warum?*, *Übernehmen / Eigener Wert / Beibehalten* und *Rückgängig*. Optional automatisch.
- **Trainingsgewicht**: Doppelprogression je Übung, Gerät und Wiederholungsbereich. Alle Sätze im oberen Bereich mit genug Reserve → Gewicht steigern; unter dem Bereich → halten/reduzieren. Anderes Gerät = neue Progression.
- **Muskelerholung & Wochenvolumen** sind **Schätzungen** (direkte Sätze 1,0, indirekte 0,5), keine Messungen.
- Gewichtszunahme wird **nie** als Muskelaufbau ausgegeben; Taillenumfang und Fotos geben Kontext.

## 5. Daten
- **Sicherung**: JSON (vollständig, mit/ohne Fotos), CSV-ZIP (Excel/Numbers; Semikolon, Dezimalkomma), PDF-Bericht.
- **Import**: ersetzen oder zusammenführen. **Alle Daten löschen** verlangt die Eingabe „LÖSCHEN“.
- **Open Food Facts** (Barcode/Online-Suche) ist standardmäßig **aus** und wird nur nach deiner Zustimmung genutzt; übertragen wird nur Suchbegriff/Barcode.
