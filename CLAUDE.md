# Notenverwaltungs-App

Notenverwaltung für Lehrkräfte (Oberstufe, 15-Punkte-System), für Computer und Handy.

## Wichtige Dokumente
- Anforderungen: docs/ANFORDERUNGEN.md (Muss/Soll/Kann, Nummern F1–F24, B1–B15, T1–T11)

## Leitlinien
- Erst Version 1 (alle "Muss"-Punkte), keine Stundenplan- oder Kalenderfunktionen
- Offline zuerst, Daten lokal und verschlüsselt, Sync nur über selbst gewählten Speicher
- Einfache Bedienung vor Funktionsumfang

## Technik
- Code in `app/`: React + TypeScript + Vite, Zustand (zustand), IndexedDB (idb-keyval). Tests: `npm test` (vitest).
- Alle Noten intern als Punkte 0–15, Anzeige je Kurs als Punkte oder Note 1–6.
- Lokale Daten verschlüsselt (AES-GCM, Schlüssel per PBKDF2 aus der PIN), siehe `src/lib/crypto.ts`, `src/lib/storage.ts`.
- Sync: eine verschlüsselte Datei `Notenapp/notenapp-sync.enc` auf WebDAV, Drei-Wege-Abgleich in `src/lib/sync/merge.ts`.
- Im Browser kann WebDAV an CORS scheitern; die App-Hülle setzt ein eigenes fetch über `setFetch` (webdav.ts).
- `course.students` steht immer in der gewählten Reihenfolge (`orderStudents` in calc.ts). Mündliche Eindrücke liegen in `course.impressions`, getrennt von `grades`, und dürfen nie in Schnitte eingehen.
- Neue Felder in der Sync-Datei: `SYNC_SCHEMA` erhöhen und `restoreMissing` (merge.ts) ergänzen, sonst löschen ältere App-Versionen sie beim Abgleich.
