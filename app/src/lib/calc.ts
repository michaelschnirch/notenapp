import { formatGrade, viertelWholeNote } from './grading'
import { GENDERS, type Course, type EventKind, type GradingSystem, type Rounding, type Student, type StudentSort } from './model'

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
  // Viertelnoten: ganze Note, ab x,5 die schlechtere (Entscheidung Michael, 2026-12-12); sonst Rundungsart des Kurses
  const suggested =
    avg === null ? null : course.system === 'viertel' ? 18 - 3 * viertelWholeNote(avg) : roundPoints(avg, course.rounding)
  const o = course.overrides[studentId]
  if (o) return { suggested, final: o.points, overridden: true, reason: o.reason }
  return { suggested, final: suggested, overridden: false }
}

export interface SpiegelBucket {
  /** Beschriftung, z. B. "11" oder "2" */
  label: string
  /** Punktzahl für Farbe und Sortierung */
  points: number
  count: number
}

export interface AssessmentStats {
  /** Notenspiegel von der schlechtesten zur besten Stufe */
  buckets: SpiegelBucket[]
  count: number
  average: number | null
  /** Anzahl unter 5 Punkten bzw. bei Viertelnoten mit Note 5 oder 6 */
  below5: number
}

/** Stufen des Notenspiegels: 0–15 Punkte (halbe zählen zur darunterliegenden) bzw. ganze Noten 6…1 bei Viertelnoten. */
function bucketOf(points: number, system: GradingSystem): number {
  return system === 'viertel' ? 6 - viertelWholeNote(points) : Math.floor(points)
}

/** Text für die Spalte „unter 5 Punkten“ je Notensystem. */
export const belowLabel = (system: GradingSystem, short = false) =>
  system === 'viertel' ? (short ? 'Note 5/6' : 'mit Note 5 oder 6') : short ? '< 5 P.' : 'unter 5 Punkten'

/** Notenspiegel und Durchschnitt einer Leistung (F12). */
export function assessmentStats(course: Course, assessmentId: string): AssessmentStats {
  const sys = course.system
  const buckets: SpiegelBucket[] =
    sys === 'viertel'
      ? [6, 5, 4, 3, 2, 1].map((n) => ({ label: String(n), points: 18 - 3 * n, count: 0 }))
      : Array.from({ length: 16 }, (_, p) => ({ label: formatGrade(p, sys), points: p, count: 0 }))
  let sum = 0
  let count = 0
  let below5 = 0
  for (const s of course.students) {
    const p = course.grades[assessmentId]?.[s.id]?.points
    if (p === null || p === undefined) continue
    buckets[bucketOf(p, sys)].count++
    sum += p
    count++
    if (sys === 'viertel' ? viertelWholeNote(p) >= 5 : p < 5) below5++
  }
  return { buckets, count, average: count ? sum / count : null, below5 }
}

/** Schüler alphabetisch nach Nachname, dann Vorname (F2). */
export function sortStudents<T extends { lastName: string; firstName: string }>(list: T[]): T[] {
  return [...list].sort(
    (a, b) =>
      a.lastName.localeCompare(b.lastName, 'de', { sensitivity: 'base' }) ||
      a.firstName.localeCompare(b.firstName, 'de', { sensitivity: 'base' }),
  )
}

/**
 * Schülerliste nach der gewählten Sortierung (F23). Bei Gleichstand alphabetisch,
 * Schüler ohne Angabe (Geschlecht, Klasse, Platz in der eigenen Reihenfolge) stehen am Ende.
 */
export function orderStudents(list: Student[], sort: StudentSort = 'name', manual: string[] = []): Student[] {
  const byName = sortStudents(list)
  const rank = (i: number) => (i < 0 ? Number.MAX_SAFE_INTEGER : i)
  switch (sort) {
    case 'gender': {
      const r = (s: Student) => rank(s.gender ? GENDERS.indexOf(s.gender) : -1)
      return byName.sort((a, b) => r(a) - r(b))
    }
    case 'class':
      return byName.sort((a, b) => {
        if (!a.className || !b.className) return Number(!a.className) - Number(!b.className)
        // numeric: 9b steht vor 10a
        return a.className.localeCompare(b.className, 'de', { sensitivity: 'base', numeric: true })
      })
    case 'manual': {
      const pos = new Map(manual.map((id, i) => [id, i]))
      const r = (s: Student) => rank(pos.get(s.id) ?? -1)
      return byName.sort((a, b) => r(a) - r(b))
    }
    default:
      return byName
  }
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
