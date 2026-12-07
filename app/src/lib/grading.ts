import type { GradingKey, GradingSystem } from './model'

/**
 * Standard-Notenschlüssel der Oberstufe (Mindestprozent je Punktzahl).
 * Index = Punkte. Lässt sich pro Kurs ändern (F5).
 */
export const DEFAULT_KEY: GradingKey = [0, 20, 27, 33, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95]

const NOTE_LABELS = ['6', '5-', '5', '5+', '4-', '4', '4+', '3-', '3', '3+', '2-', '2', '2+', '1-', '1', '1+']

/** Punkte → Note mit Tendenz, z. B. 10 → "2-" (F4/F5). */
export function pointsToNote(points: number): string {
  const p = Math.max(0, Math.min(15, Math.round(points)))
  return NOTE_LABELS[p]
}

/** Note mit Tendenz → Punkte, z. B. "2-" → 10. Gibt null zurück, wenn unbekannt. */
export function noteToPoints(note: string): number | null {
  const n = note.trim().replace('–', '-').replace('−', '-')
  if (n === '6' || n === '6-' || n === '6+') return 0
  const idx = NOTE_LABELS.indexOf(n)
  return idx >= 0 ? idx : null
}

/** Dezimale Note aus Punkten (z. B. 11 → 2,0), Formel (17 − P) / 3, begrenzt auf 1,0–6,0. */
export function pointsToDecimalNote(points: number): number {
  return Math.min(6, Math.max(1, (17 - points) / 3))
}

/** Prozent → Punkte über den Notenschlüssel (F5). */
export function percentToPoints(percent: number, key: GradingKey = DEFAULT_KEY): number {
  for (let p = 15; p >= 0; p--) {
    if (percent >= key[p]) return p
  }
  return 0
}

/**
 * Wandelt eine Eingabe aus einer Tabellenzelle in Punkte um.
 * Erlaubt: "12" (Punkte bzw. Note im Notensystem), "2-" (Note), "73%" (über Schlüssel), "" (leer).
 * Gibt undefined zurück, wenn die Eingabe ungültig ist.
 */
export function parseGradeInput(
  raw: string,
  system: GradingSystem,
  key: GradingKey = DEFAULT_KEY,
): number | null | undefined {
  const s = raw.trim().replace(',', '.')
  if (s === '') return null
  if (s.endsWith('%')) {
    const pct = Number(s.slice(0, -1))
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return undefined
    return percentToPoints(pct, key)
  }
  if (/^[1-6][+\-–−]$/.test(s)) return noteToPoints(s) ?? undefined
  if (/^\d{1,2}$/.test(s)) {
    const n = Number(s)
    if (system === 'noten') return n >= 1 && n <= 6 ? noteToPoints(String(n)) : undefined
    return n >= 0 && n <= 15 ? n : undefined
  }
  return undefined
}

/** Anzeige einer gespeicherten Punktzahl je nach Notensystem. */
export function formatGrade(points: number | null | undefined, system: GradingSystem): string {
  if (points === null || points === undefined) return ''
  return system === 'noten' ? pointsToNote(points) : String(points)
}

/** Anzeige eines Durchschnitts (Punkte mit 2 Nachkommastellen bzw. Dezimalnote). */
export function formatAverage(avg: number | null, system: GradingSystem): string {
  if (avg === null) return '–'
  const v = system === 'noten' ? pointsToDecimalNote(avg) : avg
  return v.toLocaleString('de-DE', { minimumFractionDigits: system === 'noten' ? 1 : 2, maximumFractionDigits: 2 })
}

/** Farbstufe für die Farbcodierung (B10): gut ab 10, mittel 5–9, schwach unter 5. */
export function gradeLevel(points: number | null | undefined): 'gut' | 'mittel' | 'schwach' | null {
  if (points === null || points === undefined) return null
  if (points >= 10) return 'gut'
  if (points >= 5) return 'mittel'
  return 'schwach'
}
