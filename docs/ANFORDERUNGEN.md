# Anforderungsliste Notenverwaltungs-App

Dec 7, 2026 · @Michael

## Ziel und Kurzfazit

Die eigene App soll den Kern der etablierten Programme (Noten erfassen, gewichten, Zeugnisnote berechnen) bieten, aber deutlich einfacher, schneller und schöner bedienbar sein – am Computer und auf dem Handy mit verlässlicher Synchronisation.

Die Recherche zeigt ein klares Muster: Funktionen haben NotenBox und TeacherTool reichlich. Was Nutzer bemängeln, sind unübersichtliche Oberflächen, lange Einarbeitung und vor allem unzuverlässige Synchronisation zwischen Geräten bis hin zu Datenverlust. Neue Anbieter wie Grady gewinnen genau mit „einfach, übersichtlich, schön“.

Daraus folgt die Leitlinie für diese App: **wenige Funktionen, die perfekt laufen**, statt eines kompletten Lehrerkalenders. Für die Oberstufe ist das 15-Punkte-System von Anfang an Pflicht.

## Was die gängigen Programme können

Alle Programme berechnen gewichtete Durchschnitte und speichern lokal; sie unterscheiden sich vor allem bei Plattformen, Sync und Zusatzfunktionen.

| Programm | Plattformen | Kernfunktionen Noten | Zusatzfunktionen | Sync / Daten | Preis |
| --- | --- | --- | --- | --- | --- |
| [NotenBox](https://www.awin.de/notenboxIpad.html) | Windows, macOS, iPad, iPhone, Android | Arbeiten anlegen, Notenschlüssel, Notenspiegel, Gewichtung, Notiz zur Note, Notenimport, Leistungsverlauf, Statistik, Zeugnisnoten | Strichlisten, Klassenbuch, bis zu 3 Sitzpläne mit Fotos, Versetzen, viele Ausdrucke (Etiketten, Notenschlüssel, Sitzplan) | Mobil ↔ PC/Mac, Schulserver, Nextcloud, WebDAV | Abo (App) |
| [TeacherTool](https://teachertool.de/teachertool-complete/) | iPhone, iPad, Mac (Apple-Chip), Desktop-Zusatzprogramm | Notenbuch, Leistungsanalyse | Kursbuch mit Stundenplanung und Dateianhängen, Fehlzeiten, Bemerkungen, Checklisten, Sitzplan, Gruppenbildung | iCloud mit Pseudonymisierung, WebDAV | 28 € einmalig oder 29,99 €/Jahr (Complete) |
| [TeacherStudio](https://teacherstudio.de/) | Windows, macOS, Android, iOS | Automatische Endnote, pädagogische Note überschreibbar, viele Notensysteme integriert | Stundenplan und Kalender, Kursheft, Fehlzeiten, Hausaufgaben, Checklisten, Sitzplan, Kontakte, PDF-Druck | WebDAV (Nextcloud, iServ), OneDrive, Google Drive; verschlüsselte Sicherung | 2 Kurse gratis, Vollversion ca. 25–30 € |
| [Grady](https://grady.education/) | macOS (Desktop) | Note oder Punktzahl, Notenschlüssel, prozentuale oder Faktor-Gewichtung, Rundungslogik, Halbjahre getrennt/gemeinsam | Klassenübersicht wie Excel, Schüler- und Leistungs-Dashboard, Vorlagen, Schuljahr übernehmen, Dark Mode, Druckansicht | Offline, Backup als Datenbank oder Excel; Sync erst in Pro geplant | 25 € einmalig |
| [Der Notenrechner](https://notenrechnerapp.de/notenverwaltungs-apps-vergleich/) | iPhone, iPad, Android | Klausuren, mündliche Noten, Zeugnisnoten | – | Nur lokal, manueller Backup-Export | 5,99 € (iOS), Android gratis |

Weitere Anbieter laut Übersicht: flixGRADE (Notenlisten, Sitzplan, Kursbuch), Maiß Lehrer-App (Desktop-Mobil-Sync) und Lehrmeister (Web-App plus Mobil). Einordnung von TeacherTool aus Praxissicht: [Deutsches Schulportal](https://deutsches-schulportal.de/unterricht/teachertool-planen-und-dokumentieren-in-einer-app/).

## Lehren aus der Nutzerkritik

Die App-Store-Bewertungen liegen bei 2,6/5 (TeacherTool Complete, Mac) und 3,7/5 (NotenBox 2021+); die Kritik wiederholt sich und ergibt direkt Anforderungen.

| Kritik der Nutzer | Quelle | Folge für unsere App |
| --- | --- | --- |
| Sync zwischen Mac und iPad klappt „nur manchmal“, Noten fehlen auf dem anderen Gerät, Datenbanken beschädigt | [TeacherTool-Rezensionen](https://apps.apple.com/de/app/1219948639?see-all=reviews&platform=mac), [NotenBox-Rezensionen](https://apps.apple.com/de/app/1507949975?see-all=reviews&platform=iphone) | Sync als Kernfunktion mit Konfliktlösung, Statusanzeige und automatischen Backups |
| Desktop-Verbindung scheitert im Schul-WLAN, braucht Admin-Hilfe | TeacherTool-Rezensionen | Kein Direkt-WLAN-Pairing; Sync über Cloud-Ordner oder Server |
| Nicht intuitiv, Handbuch nötig, uneinheitliche Gesten | TeacherTool-Rezensionen, Schulportal | Einheitliche Bedienlogik, Einrichtung in unter 5 Minuten |
| Notenspalten nicht per Drag & Drop verschiebbar, Umbenennen braucht mehrere Klicks | TeacherTool-Rezensionen | Direktbearbeitung in der Tabelle, Drag & Drop |
| Schrift zu klein und nicht einstellbar, geringer Kontrast | TeacherTool-Rezensionen | Zoom, große Schrift, gut lesbare Kontraste |
| Unübersichtlich, Wunsch nach „Was brauche ich täglich auf einen Blick“ | NotenBox-Rezensionen | Startseite mit der aktuellen Stunde und schnellen Aktionen |
| Keine Entsperrung per Touch ID | NotenBox-Rezensionen | Biometrische Sperre |
| Fehlzeiten, Material und Hausaufgaben nicht direkt im Sitzplan eintragbar | NotenBox-Rezensionen | Schnelleingabe direkt im Sitzplan |
| PDF-Export der Notenliste fehlt | TeacherTool-Rezensionen | PDF- und Excel-Export überall, wo Listen erscheinen |
| Ständige Bitte um Bewertung | beide | Keine Pop-ups, keine Werbung |

Positiv hervorgehoben werden der PDF-Export der Notenlisten (NotenBox) und die Pseudonymisierung beim iCloud-Sync (TeacherTool).

## Funktionale Anforderungen

Priorität: **Muss** = erste Version, **Soll** = bald danach, **Kann** = später oder optional.

| Nr. | Bereich | Anforderung | Priorität |
| --- | --- | --- | --- |
| F1 | Klassen & Kurse | Klassen/Kurse pro Schuljahr und Halbjahr anlegen, Fach zuordnen | Muss |
| F2 | Klassen & Kurse | Schülerliste per Einfügen aus Excel/CSV importieren, alphabetisch sortiert | Muss |
| F3 | Klassen & Kurse | Kurs als Vorlage speichern, Struktur ins neue Schuljahr übernehmen | Soll |
| F4 | Notensysteme | 15-Punkte-System (Oberstufe) und Noten 1–6 mit Tendenzen (+/−) | Muss |
| F5 | Notensysteme | Umrechnung Punkte ↔ Note, eigene Notenschlüssel (Prozent → Punkte) | Muss |
| F6 | Leistungen | Leistungsarten: Klausur, GFS/Referat, mündlich, Test, Sonstiges | Muss |
| F7 | Leistungen | Gewichtung prozentual (z. B. schriftlich 50 %, mündlich 50 %) oder per Faktor | Muss |
| F8 | Leistungen | Klausur mit Aufgabenpunkten erfassen, Note automatisch über Schlüssel | Soll |
| F9 | Leistungen | Notiz/Kommentar zu jeder einzelnen Note | Muss |
| F10 | Berechnung | Automatischer Durchschnitt je Kategorie und gesamt, wählbare Rundungslogik | Muss |
| F11 | Berechnung | Halbjahres- und Zeugnisnote vorschlagen, pädagogisch überschreibbar mit Begründung | Muss |
| F12 | Auswertung | Notenspiegel und Durchschnitt pro Klausur | Muss |
| F13 | Auswertung | Schülerprofil mit Leistungsverlauf (Diagramm), Notizen, Zeugnisnote | Soll |
| F14 | Auswertung | „Was brauche ich noch?“: nötige Punkte für eine Zielnote | Kann |
| F15 | Mündlich | Schnellerfassung mündlicher Noten im Unterricht (ein Tipp pro Schüler) | Muss |
| F16 | Unterricht | Fehlzeiten (entschuldigt/unentschuldigt), fehlende Hausaufgaben als Strichliste | Soll |
| F17 | Unterricht | Sitzplan mit Drag & Drop, Eingaben direkt im Sitzplan | Kann |
| F18 | Unterricht | Zufallsauswahl und Gruppenbildung | Kann |
| F19 | Export | Notenliste als PDF und Excel, Notenspiegel drucken | Muss |
| F20 | Export | Schülerübersicht als PDF für Elterngespräche | Soll |
| F21 | Suche | Globale Suche nach Schüler, Kurs, Leistung | Soll |
| F22 | Archiv | Abgeschlossene Schuljahre archivieren, nur lesbar | Soll |
| F23 | Klassen & Kurse | Schülerliste sortieren: alphabetisch, nach Geschlecht, nach Klasse (gemischte Kurse) oder von Hand | Soll |
| F24 | Mündlich | Mündlicher Eindruck (−−, −, 0, +, ++) als Hinweis, zählt nie in eine Note | Soll |

Bewusst nicht enthalten: Stundenplan, Kalender, Unterrichtsplanung. Das sind die Bereiche, die TeacherTool und TeacherStudio schwer machen.

## Bedienung und Design

Computer und Handy bekommen unterschiedliche Rollen: Am Computer wird gerechnet und ausgewertet, am Handy wird im Unterricht schnell erfasst – genau diese Aufteilung beschreibt auch TeacherTool als Stärke.

**Computer (große Ansicht)**

- B1 (Muss): Notentabelle wie in Excel: Schüler als Zeilen, Leistungen als Spalten, Durchschnitte rechts, fixierte Kopfzeile und Namensspalte.
- B2 (Muss): Direkt in der Zelle tippen, mit Tab und Pfeiltasten weiter; Spalten per Drag & Drop umsortieren.
- B3 (Soll): Tastaturkürzel für häufige Aktionen (neue Leistung, Export, Suche).
- B4 (Soll): Zoom der Tabelle und einstellbare Schriftgröße.

**Handy (Unterricht)**

- B5 (Muss): Startseite „Jetzt“: aktueller Kurs, drei Schnellaktionen (mündliche Note, Fehlzeit, Notiz).
- B6 (Muss): Mündliche Note in höchstens drei Tipps: Schüler wählen, Punkte antippen, fertig.
- B7 (Muss): Große Tippflächen, Bedienung mit einer Hand.
- B8 (Soll): Rückgängig-Knopf nach jeder Eingabe statt Bestätigungsdialogen.

**Gestaltung (beide Geräte)**

- B9 (Muss): Ruhiges, modernes Design mit viel Weißraum, klarer Typografie und einer Akzentfarbe.
- B10 (Muss): Farbcodierung der Noten (z. B. grün ab 10 Punkten, gelb 5–9, rot unter 5), abschaltbar und farbenblind-tauglich.
- B11 (Muss): Hell- und Dunkelmodus.
- B12 (Soll): Kleine Diagramme (Leistungsverlauf, Notenspiegel) statt reiner Zahlen.
- B13 (Muss): Einheitliche Bedienlogik überall: gleiche Gesten, gleiche Symbole, gleiche Positionen.
- B14 (Muss): Einrichtung einer ersten Klasse in unter 5 Minuten ohne Handbuch.
- B15 (Muss): Keine Werbung, keine Bewertungs-Pop-ups.

## Technik, Synchronisation, Datenschutz

Daten bleiben lokal und verschlüsselt; Sync läuft nur verschlüsselt über einen Speicher, den die Lehrkraft selbst wählt – so machen es auch NotenBox (Nextcloud/WebDAV) und TeacherStudio.

| Nr. | Anforderung | Priorität |
| --- | --- | --- |
| T1 | Läuft auf Windows oder Mac sowie iPhone oder Android (gemeinsame Codebasis, z. B. Web-App/PWA oder plattformübergreifendes Framework) | Muss |
| T2 | Volle Funktion offline; Sync nur, wenn Netz da ist | Muss |
| T3 | Lokale Datenbank, verschlüsselt (z. B. AES-256), Zugang per PIN, Face ID oder Touch ID | Muss |
| T4 | Sync über selbst gewählten Speicher: Nextcloud/WebDAV, iServ, OneDrive; Inhalte vor dem Hochladen Ende-zu-Ende verschlüsselt | Muss |
| T5 | Keine Pairing-Verbindung im Schul-WLAN nötig | Muss |
| T6 | Sync-Status sichtbar ("Alles synchron", "3 Änderungen ausstehend"), Konflikte werden angezeigt, nie still überschrieben | Muss |
| T7 | Automatisches Backup täglich, mehrere Versionen, Wiederherstellen per Klick | Muss |
| T8 | Export und Import aller Daten als offene Datei (Excel/CSV, JSON) – kein Einsperren | Muss |
| T9 | Kein Konto beim App-Anbieter, keine Tracker, keine Werbung | Muss |
| T10 | Datenschutzhinweis und Verarbeitungsverzeichnis-Vorlage für die Schulleitung (Freigabe nach Landesvorgaben Baden-Württemberg prüfen) | Soll |
| T11 | Pseudonymisierte Sync-Daten wie bei TeacherTool (Namen verlassen das Gerät nie im Klartext) | Kann |

Offene Frage: Welcher Sync-Speicher ist an deiner Schule erlaubt bzw. vorhanden (z. B. Nextcloud, iServ, Moodle-Umgebung)?

## Ausbaustufen

Die erste Version deckt alle Muss-Punkte ab und reicht, um ein Halbjahr Oberstufe komplett digital zu führen.

1. **Version 1 – Kern:** Kurse und Schüler (F1, F2), 15-Punkte-System und Gewichtung (F4–F7, F9–F12), mündliche Schnellerfassung am Handy (F15), PDF/Excel-Export (F19), Notentabelle und Design (B1–B2, B5–B7, B9–B15), lokale Verschlüsselung, Backup und Sync (T1–T9).
2. **Version 2 – Komfort:** Klausuren mit Aufgabenpunkten (F8), Schülerprofil mit Verlauf (F13), Fehlzeiten und Hausaufgaben (F16), Vorlagen und Schuljahreswechsel (F3, F22), Elterngespräch-PDF (F20), Suche und Tastaturkürzel.
3. **Version 3 – Extras:** Sitzplan mit Direkteingabe (F17), Zufallsauswahl und Gruppen (F18), Zielnoten-Rechner (F14), Pseudonymisierung beim Sync (T11).

## Quellen

- [NotenBox iPad – Funktionsübersicht](https://www.awin.de/notenboxIpad.html)
- [NotenBox 2021+ – App-Store-Rezensionen](https://apps.apple.com/de/app/1507949975?see-all=reviews&platform=iphone)
- [TeacherTool Complete – Herstellerseite](https://teachertool.de/teachertool-complete/)
- [TeacherTool Complete – App-Store-Rezensionen](https://apps.apple.com/de/app/1219948639?see-all=reviews&platform=mac)
- [Deutsches Schulportal – TeacherTool im Praxiseinsatz](https://deutsches-schulportal.de/unterricht/teachertool-planen-und-dokumentieren-in-einer-app/)
- [TeacherStudio – Herstellerseite](https://teacherstudio.de/)
- [Grady – Herstellerseite](https://grady.education/)
- [Der Notenrechner – Vergleich von Notenverwaltungs-Apps](https://notenrechnerapp.de/notenverwaltungs-apps-vergleich/)
