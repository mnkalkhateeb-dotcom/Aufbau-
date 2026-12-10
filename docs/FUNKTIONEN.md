# AUFBAU – Funktionsumfang, Tests, Grenzen

Stand: Version 1.0. Alles unter „Funktionen“ ist implementiert **und** wurde im Browser durchgeklickt (Playwright, 390×844 iPhone-Format, Hell/Dunkel, Tablet, Desktop) oder per Test abgedeckt.

## Funktionen
**Heute** – Begrüßung mit Programmwoche/-tag, Gewichtskarte (aktuell, Seit-Start, nächstes Ziel, Fortschrittsbalken, 6-Wochen-Chart mit 7-Tage-Schnitt, Prognose), Empfehlung des Tages mit „Warum?“, Schnellaktionen (Gewicht, Mahlzeit, Training, Wasser, Kreatin, Check-in), Training/Ernährung/Erholung (Reihenfolge je Phase), Kalorien- und Makro-Ringe.
**Check-in** – Gewicht, Schlaf (Stunden/Qualität), Erholung, Muskelkater + betroffene Muskeln, Energie, Stress, Schmerzen; Skalen 1–5; überspringen, später, nachträglich für vergangene Tage; fehlende Werte zählen nie als 0.
**Gewicht & Trend** – 7-Tage-Schnitt, Vorwoche, 14/30-Tage, Monatsübersicht, % und g pro Woche, Ausreißer-Erkennung, Prognose zu 70/75 kg (als unverbindlich markiert), Taillenverlauf. Mehrfachwiegen am Tag/nachträgliche Korrektur möglich.
**Kalorien** – Mifflin-St-Jeor (1.635 kcal Grundumsatz bei 24 J./176 cm/65 kg), Startziel 2.800 kcal / 140 / 380 / 80 g, dynamische Makros (Protein 1,6–2,2 g/kg, Fett ≈ 25 %, Rest Kohlenhydrate, nie negativ). **Automatische Wochenprüfung** mit allen geforderten Regeln (Verlust +200, <0,15 % +150, 0,15–<0,25 % optional +100, 0,25–0,5 % halten, >0,5–0,7 % beobachten, >0,7 % −150…−200; ≥14 Tage Beobachtung, ≥5 Wiegungen/Woche, Dokumentation, keine Erhöhung bei verfehltem Ziel, 14 Tage Pause, widersprüchliche Daten → länger beobachten, keine kumulativen Änderungen; Störfaktoren Kohlenhydrat-/Salzwechsel, Kreatin-Start). Übernehmen / Eigener Wert / Beibehalten / Auto-Modus / Rückgängig, Verlauf bleibt erhalten.
**Ernährung** – 6 Mahlzeiten, Nährwerte inkl. Ballaststoffe/Zucker/ges. Fett/Salz, Suche (≈ 75 Lebensmittel, Richtwerte), Zuletzt, Favoriten, eigene Lebensmittel, Rezepte (Aufbau-Shake editierbar), Vorlagen, Schnell-Eintrag, Gestern kopieren, Roh/Gekocht-Umschalter, Barcode-Scanner (Kamera) + manuelle EAN, Open Food Facts (nur mit Zustimmung), Foto-Schätzung (als „Schätzung“ markiert), Vorschläge aus verbleibenden Makros, Wasser, „Tag vollständig“.
**Training** – FITINN-Wochenplan (Mo Push, Di Pull, Mi frei, Do Legs, Fr Upper, Sa Lower, So frei), 7–8 Übungen/Tag, Plan editierbar (Übungen hinzufügen/verschieben/löschen, Sätze, Wdh., Pausen, Wochentage tauschen), Übungsbibliothek mit Gerätemodell/-nummer/-status (bestätigt/Vergleich/offen), Sitz-/Griffeinstellung, Gewichtsstufen, eigenes Gerätefoto. Verpasste Tage: *Nachholen/Vorziehen*.
**Gym-Modus** (Vollbild) – Satz-Eingabe mit ±, Aufwärm-/Arbeits-/Dropsätze, RIR, automatischer Pausen-Timer (zeitstempelbasiert, korrekt nach App-Wechsel), ±15 s, Pause/Fortsetzen, Zusatzsatz/Satz löschen, Übung ersetzen/überspringen/umsortieren, Notizen, Technik-/Schmerz-Flags, Wake Lock, Ton, Wiederherstellung nach App-Neustart, Zusammenfassung mit Dauer/Volumen/Rekorden.
**Progression** – Doppelprogression je Übung × Gerät × Wiederholungsbereich, Lastarten (Steckgewicht, pro Seite, pro Hand, Gegengewicht, Körpergewicht), Epley-1RM, Bestleistungen; 12-Wochen-Einstieg (RIR 3–4 → 1–2, Satzaufbau), danach unbegrenzt; Blockauswertung nach Woche 12.
**Fortschritt** – Zeiträume 7 T…Alles; Charts (tippbar, mit Deutung): Gewicht, Kalorien/Protein/KH/Fett je Tag mit Ziel, Trainings/Woche, Volumen, Kraftverlauf je Übung, Bestleistungen; **Anatomie vorne/hinten** (Erholung & Wochenvolumen je Muskel, antippbar); Körpermaße (wöchentlich Taille, 4-wöchentlich alle), private Fortschrittsfotos mit Vorher/Nachher-Regler.
**Coach** – regelbasierte Empfehlungen mit „Warum?“, Kalorienkarte, Trainingsblock, Wochenberichte (+PDF), Meilensteine (Gewicht erst nach Trendbestätigung), Zielverlauf.
**Erinnerungen** – 8 konfigurierbare (Standardzeiten 07:30/08:00/12:30/16:30/18:30/21:30/22:00, Sonntagsbericht), Europe/Vienna, nur wenn Aufgabe offen, Deduplizierung, Mindestabstand, Ruhezeit, Berechtigungs-Erklärung, Testbenachrichtigung, **Kalender-Export (.ics)** für echte Hintergrund-Alarme.
**Daten** – JSON-Sicherung (mit/ohne Fotos), CSV-ZIP, PDF-Bericht, Import (ersetzen/zusammenführen), alles löschen (Texteingabe), offline-first, Persistenz-Anfrage. Keine Konten/Tracker/API-Schlüssel.
**Design** – eigenes Designsystem (anthrazit + smaragd), Logo/App-Icon, Inter, Dark/Light/System, Safe Areas, reduzierte Bewegung, Leer-/Fehlerzustände, Skeletons.

## Testergebnisse
| Prüfung | Ergebnis |
|---|---|
| Automatisierte Tests (`npm test`) | **111 bestanden**, 0 fehlgeschlagen (1 absichtlich übersprungen: Demo-Generator, nur mit `DEMO=1`) |
| – Kernlogik (`core`, 25) | BMR 1.635, Makros, deutsche Zahlen, DST/Zeitzone, Trends, Prognose, Periodisierung |
| – Kalorien (`calories`, 20) | alle Bänder, Ausreißer, Kreatin/Kohlenhydrat-Störfaktor, Cooldown, Unterreporting |
| – Progression (`progression`, 21) | Steigern/Halten/Reduzieren, Gerätewechsel, Lastarten, 1RM |
| – Datenebene (`services`, 32) | Seeding idempotent, doppelte Wiegungen/Korrekturen, Check-in-Skip, Anpassung annehmen/ablehnen/Undo/Auto, Tagebuch, Session starten/wiederherstellen/abbrechen/pausieren, **gleichzeitige Änderungen**, PRs, Meilensteine, Berichte, Backup/Import/Löschen |
| – Erweitert (`extras`, 13) | Erinnerungen (Zeit/Erledigt/Dedupe/Ruhezeit/Sonntag), ICS, CSV/ZIP, Lebensmittelsuche, Open-Food-Facts-Parser, Rezepte, Planbearbeitung |
| TypeScript strict | 0 Fehler |
| Produktions-Build + PWA | ✓ Service Worker, 28 vorgecachte Dateien, Manifest, Icons |
| **E2E mit echten Klicks** (`scripts/e2e.cjs`) | Onboarding → Gewicht → Check-in → Mahlzeit suchen/eintragen → Training komplett (11 Sätze, Pausen-Timer) → Abschluss/Zusammenfassung → Neustart (Daten bleiben) → JSON-Export (Inhalt geprüft) → **Offline-Neustart** — alles ✓, keine Konsolenfehler |
| Visuelle Seitenchecks | iPhone 390×844 (Dunkel/Hell), Tablet 820, Desktop 1280 – Screenshots in `docs/screens/` |

Beim Testen gefundene und behobene Fehler: verlorene Sätze bei schnell aufeinanderfolgenden Aktionen (jetzt serialisierte Updates + Regressionstest), abgeschnittene Zahlenfelder in schmalen Spalten, Seitenkopf-Layout, Meilenstein-Toast zeigte ID statt Titel, Satz ohne Gewicht wurde protokolliert (jetzt Hinweis).

## Bekannte Grenzen (bewusst ehrlich)
1. **FITINN-PDF/Gerätefotos nicht erhalten.** Pausenzeiten Mo (180/180/120/120/90/120/120) sind wie vorgegeben; **alle übrigen Pausen, Satz-/Wdh.-Zahlen und Gerätemodelle sind begründete Standardwerte** und mit dem PDF abzugleichen (Training → Plan bearbeiten). Geräte-Bilder sind **eigene schematische Illustrationen** („Illustration“, Status „nicht bestätigt“); eigenes Foto je Gerät hochladbar.
2. **Hintergrund-Benachrichtigungen:** iOS-Web-Apps können ohne Push-Server nicht im Hintergrund benachrichtigen. In-App-Erinnerungen laufen nur bei geöffneter App; Alarme bei geschlossener App über den .ics-Export (Apple Kalender).
3. **Lebensmitteldatenbank** ist klein (≈ 75 typische Lebensmittel, Richtwerte). Größere Auswahl nur online über Open Food Facts (Opt-in) oder eigene Einträge. Barcode-Scan braucht Kamerazugriff und HTTPS.
4. **Foto-Schätzung** erkennt nichts automatisch – die Werte schätzt der Nutzer. Kein KI-Chat; der Coach ist rein regelbasiert (bewusst, nachvollziehbar).
5. Keine Cloud-Synchronisation, kein Apple Health/Watch; Gerätewechsel per Sicherungsdatei.
6. Nur kg/cm; nur Deutsch (keine Sprachumschaltung/RTL).
7. iPhone-Safari: keine Vibration; Daten können bei langer Nichtnutzung gelöscht werden → regelmäßig sichern.
8. Muskelerholung, Wochenvolumen (direkt 1,0/indirekt 0,5) und 1RM sind **Schätzungen**; die App ersetzt keine ärztliche/trainerische Beratung.
9. Nicht auf einem echten iPhone getestet (Test in Chromium mit iPhone-Viewport). Bitte nach Installation kurz Gewicht, Training und Offline-Start prüfen.
