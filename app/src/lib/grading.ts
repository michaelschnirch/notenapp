import type { Assessment, GradingKey, GradingSystem, Rounding } from './model'

/**
 * Standard-Notenschlüssel der Oberstufe (Mindestprozent je Punktzahl).
 * Index = Punkte. Lässt sich pro Kurs ändern (F5).
 */
export const DEFAULT_KEY: GradingKey = [0, 20, 27, 33, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95]

/**
 * Viertelnoten (Notensystem „viertel“): Index k = 0…20, Note = 6 − k/4, Punkte = 0,75·k.
 * 2- = 2,25, 2-3 = 2,5, 3+ = 2,75.
 */
export const VIERTEL_LABELS = ['6', '6+', '5-6', '5-', '5', '5+', '4-5', '4-', '4', '4+', '3-4', '3-', '3', '3+', '2-3', '2-', '2', '2+', '1-2', '1-', '1']

/**
 * Standard-Notenschlüssel für Viertelnoten (Mindestprozent je Stufe, Index wie VIERTEL_LABELS).
 * Ganze Noten: 1 ab 92 %, 2 ab 81 %, 3 ab 67 %, 4 ab 50 %, 5 ab 30 %; die Viertel teilen diese Bereiche.
 * Halbe Noten wie 2-3 gehören zur schlechteren ganzen Note (Zeugnisregel). Pro Kurs änderbar.
 */
export const VIERTEL_KEY: GradingKey = [0, 10, 20, 30, 35, 40, 45, 50, 55, 59, 63, 67, 71, 74, 78, 81, 84, 86, 89, 92, 96]

/** Standard-Notenschlüssel je Notensystem. */
export const defaultKey = (system: GradingSystem): GradingKey => [...(system === 'viertel' ? VIERTEL_KEY : DEFAULT_KEY)]

/** Punkte zur Stufe i eines Notenschlüssels (Viertel-Schlüssel haben 21 Stufen à 0,75 P.). */
const keyPoints = (i: number, key: GradingKey) => (key.length === VIERTEL_LABELS.length ? i * 0.75 : i)

/** Viertelnoten: Punkte → Note (15 → 1, 0 → 6). */
export const viertelNote = (points: number) => 6 - points / 3

/** Viertelnoten: Note → Punkte, auf Viertel gerundet und auf 1–6 begrenzt (2,3 → 2,25 → 11,25 P.). */
export function viertelPoints(note: number): number {
  const n = Math.min(6, Math.max(1, Math.round(note * 4) / 4))
  return 18 - 3 * n
}

/** Viertelnoten: Bezeichnung zu einer gespeicherten Punktzahl, z. B. 11,25 → "2-". */
export function viertelLabel(points: number): string {
  const k = Math.min(20, Math.max(0, Math.round(points / 0.75)))
  return VIERTEL_LABELS[k]
}

/** Ganze Zeugnisnote eines Viertelnoten-Kurses als Note 1–6: ab x,5 die schlechtere (2,5 → 3). */
export function viertelWholeNote(avgPoints: number): number {
  return Math.min(6, Math.max(1, Math.floor(viertelNote(avgPoints) + 0.5 + 1e-9)))
}

/**
 * Rechnet eine gespeicherte Punktzahl beim Wechsel des Notensystems um, damit die Note gleich bleibt.
 * Punkte/Tendenz nutzen 17 − 3·Note (6 = 0 P.), Viertel 18 − 3·Note.
 */
export function convertPoints(points: number, from: GradingSystem, to: GradingSystem): number {
  const fromV = from === 'viertel'
  const toV = to === 'viertel'
  if (fromV === toV) return points
  if (toV) return viertelPoints(points <= 0 ? 6 : (17 - points) / 3)
  return snapHalf(17 - 3 * viertelNote(points))
}

const NOTE_LABELS = ['6', '5-', '5', '5+', '4-', '4', '4+', '3-', '3', '3+', '2-', '2', '2+', '1-', '1', '1+']

/** Rundet auf halbe Punkte (z. B. 10,3 → 10,5) und begrenzt auf 0–15. */
export function snapHalf(value: number): number {
  return Math.max(0, Math.min(15, Math.round(value * 2) / 2))
}

/** Zahl mit Komma, ohne überflüssige Nullen (10.5 → "10,5", 11 → "11"). */
export function deNumber(n: number): string {
  return String(n).replace('.', ',')
}

/** Halbe Noten, die genau zwischen zwei ganzen Noten liegen (1,5 … 5,5), als Punkte. */
export const HALF_NOTES = [1.5, 2.5, 3.5, 4.5, 5.5].map((n) => ({ label: deNumber(n), points: 17 - 3 * n }))

/**
 * Punkte → Note mit Tendenz, z. B. 10 → "2-" (F4/F5).
 * Halbe Punkte: 9,5 → "2,5" (halbe Note); andere Zwischenwerte wie 10,5 → "2-/2".
 */
export function pointsToNote(points: number): string {
  const p = snapHalf(points)
  if (Number.isInteger(p)) return NOTE_LABELS[p]
  const half = HALF_NOTES.find((h) => h.points === p)
  if (half) return half.label
  return `${NOTE_LABELS[Math.floor(p)]}/${NOTE_LABELS[Math.ceil(p)]}`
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

/** Dezimalnote → Punkte über (17 − 3·Note), auf halbe Punkte gerundet (2,5 → 9,5; 2,3 → 10). */
export function decimalNoteToPoints(note: number): number {
  return snapHalf(17 - 3 * note)
}

/** Prozent → Punkte über den Notenschlüssel (F5). */
export function percentToPoints(percent: number, key: GradingKey = DEFAULT_KEY): number {
  for (let i = key.length - 1; i >= 0; i--) {
    if (percent >= key[i]) return keyPoints(i, key)
  }
  return 0
}

/** Was in einer Notenart eingegeben werden darf (für Fehlermeldungen). */
export const GRADE_HINT: Record<GradingSystem, string> = {
  punkte: 'Bitte ganze Punkte von 0 bis 15 eingeben (oder eine Note wie 2-).',
  noten: 'Bitte eine Note von 1+ bis 6 eingeben, z. B. 2, 2+ oder 2-.',
  viertel: 'Bitte eine Viertelnote eingeben, z. B. 2, 2-, 2-3, 3+ oder 2,25.',
}

export type GradeCheck = { points: number | null } | { error: string }

/**
 * Prüft eine Eingabe aus einer Tabellenzelle und wandelt sie in Punkte um.
 * Erlaubt nur Werte der Notenskala des Kurses (Michael, 2026-12-17):
 * Punkte nur ganz 0–15, Noten mit Tendenz 1+ bis 6 (keine halben Noten),
 * Viertelnoten in Viertelschritten. Prozent ("73%") geht über den Notenschlüssel.
 * Bei einer Abweichung kommt eine Fehlermeldung mit Aufforderung zur Korrektur.
 */
export function checkGradeInput(raw: string, system: GradingSystem, key: GradingKey = DEFAULT_KEY): GradeCheck {
  const shown = raw.trim()
  const s = shown.replace(',', '.').replace(/\s+/g, '')
  const wrong = (why: string) => ({ error: `${why} ${GRADE_HINT[system]}` })
  if (s === '') return { points: null }
  if (s.endsWith('%')) {
    const pct = Number(s.slice(0, -1))
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return wrong(`„${shown}“ ist kein gültiger Prozentwert.`)
    return { points: percentToPoints(pct, key) }
  }
  if (system === 'viertel') {
    // Viertelnoten: "2-" (2,25), "2-3" oder "2/3" (2,5), "3+" (2,75), "2" oder Dezimalnote wie "2,25"
    const label = s.replace(/[–−]/g, '-').replace('/', '-')
    const k = VIERTEL_LABELS.indexOf(label)
    if (k >= 0) return { points: k * 0.75 }
    if (/^\d(\.\d{1,2})?$/.test(s)) {
      const n = Number(s)
      if (n < 1 || n > 6) return wrong(`„${shown}“ liegt nicht zwischen 1 und 6.`)
      if (!Number.isInteger(n * 4)) return wrong(`„${shown}“ gibt es bei Viertelnoten nicht.`)
      return { points: viertelPoints(n) }
    }
    return wrong(`„${shown}“ ist keine Note.`)
  }
  if (/^[1-6][+\-–−]$/.test(s)) {
    const p = noteToPoints(s)
    return p === null ? wrong(`„${shown}“ ist keine Note.`) : { points: p }
  }
  if (/^([1-5])[-–−/]([2-6])$/.test(s)) return wrong(`„${shown}“: Halbe Noten gibt es nicht.`)
  if (/^\d{1,2}(\.\d{1,2})?$/.test(s)) {
    const n = Number(s)
    if (system === 'noten') {
      if (n < 1 || n > 6) return wrong(`„${shown}“ liegt nicht zwischen 1 und 6.`)
      if (!Number.isInteger(n)) return wrong(`„${shown}“: Halbe Noten gibt es nicht.`)
      return { points: noteToPoints(String(n)) as number }
    }
    if (n < 0 || n > 15) return wrong(`„${shown}“ liegt nicht zwischen 0 und 15.`)
    if (!Number.isInteger(n)) return wrong(`„${shown}“: Halbe Punkte gibt es nicht.`)
    return { points: n }
  }
  return wrong(`„${shown}“ ist keine Note.`)
}

/** Wie checkGradeInput, gibt aber nur Punkte zurück: null = leer, undefined = ungültig. */
export function parseGradeInput(raw: string, system: GradingSystem, key: GradingKey = DEFAULT_KEY): number | null | undefined {
  const r = checkGradeInput(raw, system, key)
  return 'error' in r ? undefined : r.points
}

/** Anzeige einer gespeicherten Punktzahl je nach Notensystem. */
export function formatGrade(points: number | null | undefined, system: GradingSystem): string {
  if (points === null || points === undefined) return ''
  if (system === 'viertel') return viertelLabel(points)
  return system === 'noten' ? pointsToNote(points) : deNumber(points)
}

const EPS = 1e-9

/**
 * Durchschnitt als Zahl mit höchstens 2 Nachkommastellen (Punkte bzw. Dezimalnote).
 *
 * Mit `rounding` (Schnitte eines Schülers, aus denen die Zeugnisnote folgt) wird so gekürzt,
 * dass die angezeigte Zahl nie auf der anderen Seite einer Rundungsgrenze landet als der
 * echte Schnitt: 9,4975 P. erscheint als 9,49 (Zeugnis 9) und nicht als 9,50.
 * Ohne `rounding` (z. B. Klassenschnitt einer Klausur) wird normal kaufmännisch gerundet.
 */
export function averageValue(avg: number, system: GradingSystem, rounding?: Rounding): number {
  // Richtung in Punkten: kaufmännisch/abrunden → abschneiden, aufrunden → aufrunden, ohne → kaufmännisch
  if (system === 'viertel') {
    // Zeugnis: ab x,5 die schlechtere Note. Abschneiden hält 2,4999 bei 2,49 (Zeugnis 2).
    return round2(Math.min(6, Math.max(1, viertelNote(avg))), rounding === undefined ? 0 : -1)
  }
  const dir = rounding === undefined ? 0 : rounding === 'aufrunden' ? 1 : -1
  if (system === 'noten') {
    // Höhere Punkte = bessere (kleinere) Note, die Richtung kehrt sich also um.
    const note = Math.min(6, Math.max(1, (17 - avg) / 3))
    return round2(note, -dir)
  }
  return round2(avg, dir)
}

function round2(v: number, dir: number): number {
  const h = v * 100
  const r = dir < 0 ? Math.floor(h + EPS) : dir > 0 ? Math.ceil(h - EPS) : Math.floor(h + 0.5 + EPS)
  return r / 100 + 0 // + 0 macht aus -0 eine 0 (sonst Anzeige „-0,00“)
}

/** Anzeige eines Durchschnitts (Punkte mit 2 Nachkommastellen bzw. Dezimalnote), siehe averageValue. */
export function formatAverage(avg: number | null, system: GradingSystem, rounding?: Rounding): string {
  if (avg === null) return '–'
  const v = averageValue(avg, system, rounding)
  return v.toLocaleString('de-DE', { minimumFractionDigits: system === 'punkte' ? 2 : 1, maximumFractionDigits: 2 })
}

/** Farbstufe für die Farbcodierung (B10): gut ab 10, mittel 5–9, schwach unter 5. */
export function gradeLevel(points: number | null | undefined): 'gut' | 'mittel' | 'schwach' | null {
  if (points === null || points === undefined) return null
  if (points >= 10) return 'gut'
  if (points >= 5) return 'mittel'
  return 'schwach'
}

/** Summe und Höchstpunktzahl der Aufgabenpunkte; null, wenn noch nichts eingetragen ist (F8). */
export function taskSum(a: Assessment, taskPoints: Record<string, number> | undefined): { sum: number; max: number } | null {
  const tasks = a.tasks ?? []
  const max = tasks.reduce((m, t) => m + Math.max(0, t.max), 0)
  if (!taskPoints || !tasks.some((t) => typeof taskPoints[t.id] === 'number')) return null
  const sum = tasks.reduce((m, t) => m + (taskPoints[t.id] ?? 0), 0)
  return { sum, max }
}

/** Note (Punkte 0–15) aus Aufgabenpunkten über den Notenschlüssel des Kurses (F8). */
export function pointsFromTasks(a: Assessment, taskPoints: Record<string, number> | undefined, key: GradingKey = DEFAULT_KEY): number | null {
  const t = taskSum(a, taskPoints)
  if (!t || t.max <= 0) return null
  return percentToPoints((t.sum / t.max) * 100 + 1e-9, key)
}
