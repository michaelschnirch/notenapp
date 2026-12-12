# notenapp

Ein einfach zu bedienendes und gut zu verwaltendes Programm zur Notenverwaltung für Lehrkräfte (Oberstufe, 15-Punkte-System), für Computer und Handy.

## Stand

Version 1 entsteht in kleinen Schritten (siehe `docs/ANFORDERUNGEN.md`, Abschnitt „Ausbaustufen“).

Fertig im ersten Schritt:
- Kurse mit Schuljahr und Halbjahr, Schülerliste per Einfügen aus Excel (F1, F2)
- 15-Punkte-System und Noten 1–6 mit Tendenz, Umrechnung, eigener Notenschlüssel (F4, F5)
- Leistungsarten, Gewichtung in Prozent und per Faktor, Notiz zu jeder Note (F6, F7, F9)
- Durchschnitte, wählbare Rundung, Zeugnisnote mit pädagogischer Überschreibung (F10, F11)
- Notenspiegel pro Leistung (F12)
- Notentabelle wie in Excel mit Tastatursteuerung und Spalten verschieben (B1, B2)
- Handy-Startseite „Jetzt“ mit mündlicher Note in drei Tipps (B5–B7, F15)
- Hell-/Dunkelmodus, abschaltbare Farbcodierung, Rückgängig statt Nachfragen (B8–B11)
- Verschlüsselung mit PIN (AES-256), automatische Sperre, tägliche Sicherungen, JSON-Export (T3, T7, T8)
- Export der Notenliste als PDF und Excel, Notenspiegel drucken (F19)
- Abgleich über WebDAV (z. B. iServ) mit Ende-zu-Ende-Verschlüsselung, Statusanzeige und Konfliktanzeige (T4–T6)

## Ausprobieren (Entwicklung)

```bash
cd app
npm install
npm run dev     # startet die App im Browser
npm test        # Rechenlogik testen
```

## Apps für Windows, Mac und iPhone

Die App-Hülle ist [Tauri 2](https://v2.tauri.app) (`app/src-tauri`). Gebaut wird auf GitHub:

- **Windows:** Workflow „Windows-App bauen“ (läuft bei jedem Merge auf `main`). Installationsprogramm unter Actions → Lauf → Artifacts.
- **iPhone:** Workflow „iPhone-App bauen (TestFlight)“, von Hand starten. Braucht ein Apple-Entwicklerkonto und vier Secrets (siehe `.github/workflows/ios.yml`). Danach erscheint die App in TestFlight auf dem iPhone.
- **Mac:** Workflow „Mac-App bauen“, von Hand starten. Signiert mit Developer-ID-Zertifikat und von Apple beglaubigt; braucht zusätzlich zwei Secrets (siehe `.github/workflows/macos.yml`). Ergebnis: `.dmg` unter Actions → Lauf → Artifacts.
- **Android:** Workflow „Android-App bauen (APK)“, von Hand starten. Signiert mit eigenem Schlüssel aus drei Secrets (siehe `.github/workflows/android.yml`). Ergebnis: `.apk` unter Actions → Lauf → Artifacts.

Lokal (mit Rust): `cd app && npm run tauri dev`

## Lizenz

Die Notenapp ist freie Software unter der [GNU General Public License, Version 3 oder später](LICENSE) (GPL-3.0-or-later).
Jeder darf sie nutzen, verändern und weitergeben. Wer eine veränderte Fassung weitergibt, muss sie ebenfalls unter der GPL und mit Quellcode veröffentlichen.

© 2026 Michael Schnirch
