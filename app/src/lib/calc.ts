import type { Course, EventKind, Rounding } from './model'

const EPS = 1e-9

export function roundPoints(value: number, mode: Rounding): number {
  switch (mode) {
    case 'abrunden':
      return Math.floor(value + EPS)
    case 'aufrunden':
      return Math.ceil(value - EPS) + 0 // + 0 macht aus -0 eine 0
    default:
      return Math.floor(value + 0.5 + EPS)
  }
}

/** Gewichteter Durchschnitt einer Kategorie für einen Schüler (F7/F10). null = noch keine Note. */
export function categoryAverage(course: Course, studentId: string, categoryId: string): number | null {
  let sum = 0
  let weights = 0
  for (const a of course.assessments) {
    if (a.categoryId !== categoryId) continue
    const p = course.grades[a.id]?.[studentId]?.points
    if (p === null || p === undefined) continue
    sum += p * a.factor
    weights += a.factor
  }
  return weights > 0 ? sum / weights : null
}

/**
 * Gesamtdurchschnitt: Kategorien nach Prozent gewichtet. Kategorien ohne Noten
 * zählen nicht mit, die übrigen Gewichte werden hochgerechnet.
 */
export function totalAverage(course: Course, studentId: string): number | null {
  let sum = 0
  let weights = 0
  for (const c of course.categories) {
    const avg = categoryAverage(course, studentId, c.id)
    if (avg === null || c.weight <= 0) continue
    sum += avg * c.weight
    weights += c.weight
  }
  return weights > 0 ? sum / weights : null
}

export interface FinalGrade {
  /** Vorschlag aus der Berechnung (gerundet) */
  suggested: number | null
  /** Gültige Zeugnisnote: Überschreibung oder Vorschlag */
  final: number | null
  overridden: boolean
  reason?: string
}

/** Halbjahres-/Zeugnisnote mit pädagogischer Überschreibung (F11). */
export function finalGrade(course: Course, studentId: string): FinalGrade {
  const avg = totalAverage(course, studentId)
  const suggested = avg === null ? null : roundPoints(avg, course.rounding)
  const o = course.overrides[studentId]
  if (o) return { suggested, final: o.points, overridden: true, reason: o.reason }
  return { suggested, final: suggested, overridden: false }
}

export interface AssessmentStats {
  /** Anzahl je Punktzahl, Index = Punkte 0–15 (halbe Punkte abgerundet) */
  distribution: number[]
  count: number
  average: number | null
  /** Anteil unter 5 Punkten (unterkurs) */
  below5: number
}

/** Notenspiegel und Durchschnitt einer Leistung (F12). */
export function assessmentStats(course: Course, assessmentId: string): AssessmentStats {
  const distribution = new Array<number>(16).fill(0)
  let sum = 0
  let count = 0
  let below5 = 0
  for (const s of course.students) {
    const p = course.grades[assessmentId]?.[s.id]?.points
    if (p === null || p === undefined) continue
    distribution[Math.floor(p)]++ // halbe Punkte zählen zur darunterliegenden Stufe
    sum += p
    count++
    if (p < 5) below5++
  }
  return { distribution, count, average: count ? sum / count : null, below5 }
}

/** Schüler alphabetisch nach Nachname, dann Vorname (F2). */
export function sortStudents<T extends { lastName: string; firstName: string }>(list: T[]): T[] {
  return [...list].sort(
    (a, b) =>
      a.lastName.localeCompare(b.lastName, 'de', { sensitivity: 'base' }) ||
      a.firstName.localeCompare(b.firstName, 'de', { sensitivity: 'base' }),
  )
}

export interface SeriesPoint {
  assessmentId: string
  title: string
  date: string
  points: number
}

/** Alle Noten eines Schülers nach Datum, für den Leistungsverlauf (F13). */
export function studentSeries(course: Course, studentId: string): SeriesPoint[] {
  return course.assessments
    .flatMap((a) => {
      const p = course.grades[a.id]?.[studentId]?.points
      return p == null ? [] : [{ assessmentId: a.id, title: a.title, date: a.date, points: p }]
    })
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** Anzahl der Fehlzeiten und fehlenden Hausaufgaben (F16). */
export function eventCounts(course: Course, studentId: string): Record<EventKind, number> {
  const n: Record<EventKind, number> = { 'fehlt-e': 0, 'fehlt-u': 0, hausaufgabe: 0 }
  for (const e of course.events?.[studentId] ?? []) n[e.kind]++
  return n
}

/**
 * Gewichtung festgeschrieben (Issue 3): Sobald im Kurs eine Note steht, soll sich die Gewichtung
 * im laufenden Schuljahr nicht mehr ändern. Ändern geht dann nur noch bewusst über „Trotzdem ändern“.
 */
export function weightsLocked(course: Course): boolean {
  return Object.values(course.grades).some((col) => Object.values(col ?? {}).some((g) => g?.points != null))
}
