// Datenmodell der Notenapp. Alle Noten werden intern als Punkte 0–15 gespeichert,
// auch in Kursen mit Notensystem 1–6 (dort wird nur anders angezeigt und eingegeben).
// Halbe Punkte (z. B. 9,5 = Note 2,5) sind erlaubt; Zeugnisnoten bleiben ganze Punkte.
// Viertelnoten-Kurse rechnen linear Punkte = 18 − 3·Note (1 = 15 P., 6 = 0 P., ein Viertel = 0,75 P.),
// damit alle 21 Stufen von 1 bis 6 in 0–15 passen; ihre Zeugnisnote ist eine ganze Note.

/** punkte: 0–15 · noten: 1–6 mit Tendenz (2- = 2,33) · viertel: 1–6 in Viertelschritten (2- = 2,25, 2-3 = 2,5) */
export type GradingSystem = 'punkte' | 'noten' | 'viertel'

/** Wie der Gesamtdurchschnitt auf eine Zeugnis-Punktzahl gerundet wird (F10). */
export type Rounding = 'kaufmaennisch' | 'abrunden' | 'aufrunden'

export const ASSESSMENT_TYPES = ['Klausur', 'GFS/Referat', 'Mündlich', 'Test', 'Sonstiges'] as const
export type AssessmentType = (typeof ASSESSMENT_TYPES)[number]

export interface Category {
  id: string
  name: string
  /** Anteil an der Gesamtnote in Prozent (z. B. 50). */
  weight: number
}

/** w = weiblich, m = männlich, d = divers */
export const GENDERS = ['w', 'm', 'd'] as const
export type Gender = (typeof GENDERS)[number]

export interface Student {
  id: string
  lastName: string
  firstName: string
  /** Angaben zum Sortieren der Schülerliste (F23), beide freiwillig */
  gender?: Gender
  /** Klasse, z. B. „10a“, für Kurse aus mehreren Klassen */
  className?: string
}

/** Sortierung der Schülerliste (F23) */
export const STUDENT_SORTS = ['name', 'gender', 'class', 'manual'] as const
export type StudentSort = (typeof STUDENT_SORTS)[number]
export const SORT_LABELS: Record<StudentSort, string> = {
  name: 'Alphabetisch',
  gender: 'Geschlecht',
  class: 'Klasse',
  manual: 'Eigene Reihenfolge',
}

/** Aufgabe einer Klausur mit erreichbaren Punkten (Bewertungseinheiten, F8). */
export interface Task {
  id: string
  name: string
  max: number
}

export interface Assessment {
  id: string
  title: string
  type: AssessmentType
  categoryId: string
  /** ISO-Datum JJJJ-MM-TT */
  date: string
  /** Faktor innerhalb der Kategorie (z. B. Klausur 2, Test 1). */
  factor: number
  /** Aufgaben mit Punkten (F8). Wenn gesetzt, ergibt sich die Note aus den Aufgabenpunkten über den Notenschlüssel. */
  tasks?: Task[]
}

export interface Grade {
  points: number | null
  note?: string
  /** Erreichte Punkte je Aufgabe (F8), taskId → Punkte */
  taskPoints?: Record<string, number>
  /** Zeitpunkt der letzten Änderung (ms), wichtig für den späteren Sync. */
  updatedAt: number
}

export interface StudentNote {
  id: string
  date: string
  text: string
}

/** Fehlzeit oder fehlende Hausaufgabe (F16). */
export type EventKind = 'fehlt-e' | 'fehlt-u' | 'hausaufgabe'
export const EVENT_LABELS: Record<EventKind, string> = {
  'fehlt-e': 'Fehlt entschuldigt',
  'fehlt-u': 'Fehlt unentschuldigt',
  hausaufgabe: 'Hausaufgabe fehlt',
}

export interface StudentEvent {
  id: string
  date: string
  kind: EventKind
}

/** Mündlicher Eindruck von −− (−2) bis ++ (2) (F24). Zählt nie in eine Note. */
export type ImpressionValue = -2 | -1 | 0 | 1 | 2

export interface Impression {
  id: string
  date: string
  value: ImpressionValue
}

export interface Override {
  points: number
  reason: string
}

/** Notenschlüssel: Mindestprozent für jede Punktzahl, Index = Punkte (0–15). */
export type GradingKey = number[]

export interface Course {
  id: string
  name: string
  subject: string
  schoolYear: string
  term: 1 | 2
  system: GradingSystem
  rounding: Rounding
  categories: Category[]
  students: Student[]
  assessments: Assessment[]
  /** grades[assessmentId][studentId] */
  grades: Record<string, Record<string, Grade>>
  /** Pädagogisch überschriebene Zeugnisnoten (F11), je Schüler */
  overrides: Record<string, Override>
  /** Freie Notizen je Schüler (Schnellaktion "Notiz" am Handy) */
  studentNotes: Record<string, StudentNote[]>
  /** Fehlzeiten und fehlende Hausaufgaben je Schüler (F16) */
  events?: Record<string, StudentEvent[]>
  /** Mündliche Eindrücke je Schüler (F24), bewusst getrennt von den Noten */
  impressions?: Record<string, Impression[]>
  /** Sortierung der Schülerliste (F23), ohne Angabe alphabetisch. `students` steht immer schon in dieser Reihenfolge. */
  studentSort?: StudentSort
  /** Eigene Reihenfolge (Schüler-IDs). Bleibt erhalten, auch wenn gerade anders sortiert wird. */
  studentOrder?: string[]
  /** Abgeschlossen und archiviert: nur noch lesbar (F22) */
  archived?: boolean
  gradingKey: GradingKey
  createdAt: number
  updatedAt: number
}

export interface Settings {
  colorCoding: boolean
  theme: 'system' | 'hell' | 'dunkel'
  /** Noteneingabe in der Tabelle: Tastenfeld oder Tastatur (Standard: automatisch nach Gerät) */
  gradeInput?: 'auto' | 'pad' | 'keyboard'
  lastCourseId?: string
}

export interface AppData {
  version: 1
  courses: Course[]
  settings: Settings
}

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)
