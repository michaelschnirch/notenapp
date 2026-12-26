import { create } from 'zustand'
import { convertPoints, DEFAULT_KEY, defaultKey, deNumber, formatGrade, pointsFromTasks, viertelWholeNote } from './grading'
import { orderStudents } from './calc'
import { impressionSymbol } from './impressions'
import type { ParsedName } from './importStudents'
import {
  newId,
  type AppData,
  type Assessment,
  EVENT_LABELS,
  type Category,
  type Course,
  type EventKind,
  type GradingSystem,
  type ImpressionValue,
  type Override,
  type Settings,
  type Student,
  type StudentSort,
} from './model'
import { loadData, saveData } from './storage'
import { normalizeData } from './files'

export const emptyData = (): AppData => ({
  version: 1,
  courses: [],
  settings: { colorCoding: true, theme: 'system' },
})

export function currentSchoolYear(d = new Date()): { schoolYear: string; term: 1 | 2 } {
  const y = d.getFullYear()
  const m = d.getMonth() + 1
  const start = m >= 8 ? y : y - 1
  const term: 1 | 2 = m >= 8 || m === 1 ? 1 : 2
  return { schoolYear: `${start}/${String(start + 1).slice(2)}`, term }
}

export const todayIso = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export interface CopyOptions {
  name: string
  schoolYear: string
  term: 1 | 2
  withStudents: boolean
  withAssessments: boolean
  /** alten Kurs gleich archivieren */
  archiveSource?: boolean
}

/** Folgendes Halbjahr: 1. → 2. im selben Schuljahr, 2. → 1. im nächsten Schuljahr ("2026/27" → "2027/28"). */
export function nextTerm(schoolYear: string, term: 1 | 2): { schoolYear: string; term: 1 | 2 } {
  if (term === 1) return { schoolYear, term: 2 }
  const m = /^(\d{4})/.exec(schoolYear)
  if (!m) return { schoolYear, term: 1 }
  const y = Number(m[1]) + 1
  return { schoolYear: `${y}/${String(y + 1).slice(2)}`, term: 1 }
}

export interface StudentListUpdate {
  sort: StudentSort
  /** Eigene Reihenfolge (Schüler-IDs), falls es eine gibt */
  order?: string[]
  /** Geänderte Angaben je Schüler */
  details?: Record<string, Pick<Student, 'gender' | 'className'>>
}

interface State {
  data: AppData
  loaded: boolean
  /** Fehler beim Speichern auf dem Gerät (z. B. Speicher voll) */
  saveError: string | null
  /** Zustand vor der letzten Änderung, für "Rückgängig" (B8) */
  undoData: AppData | null
  undoLabel: string | null

  load: () => Promise<void>
  /** Beim Sperren alle Daten aus dem Arbeitsspeicher entfernen */
  clear: () => void
  undo: () => void
  replaceAll: (data: AppData) => void
  /** Daten aus dem Abgleich übernehmen (ohne Rückgängig-Hinweis) */
  replaceFromSync: (data: AppData) => void

  addCourse: (c: Pick<Course, 'name' | 'subject' | 'schoolYear' | 'term'> & Partial<Course>, students?: ParsedName[]) => string
  updateCourse: (id: string, patch: Partial<Course>) => void
  deleteCourse: (id: string) => void
  /** Kurs archivieren bzw. zurückholen (F22) */
  setArchived: (id: string, archived: boolean) => void
  /** Neuer Kurs aus einem bestehenden: Vorlage oder Schuljahres-/Halbjahreswechsel (F3) */
  copyCourse: (sourceId: string, opts: CopyOptions) => string

  addStudents: (courseId: string, names: ParsedName[]) => void
  updateStudent: (courseId: string, studentId: string, patch: Partial<ParsedName>) => void
  removeStudent: (courseId: string, studentId: string) => void
  /** Sortierung, eigene Reihenfolge sowie Klasse und Geschlecht in einem Schritt ändern (F23) */
  updateStudentList: (courseId: string, u: StudentListUpdate) => void

  addAssessment: (courseId: string, a: Omit<Assessment, 'id'>) => string
  updateAssessment: (courseId: string, id: string, patch: Partial<Assessment>) => void
  removeAssessment: (courseId: string, id: string) => void
  moveAssessment: (courseId: string, from: number, to: number) => void
  setCategories: (courseId: string, categories: Category[]) => void

  setGrade: (courseId: string, assessmentId: string, studentId: string, points: number | null, label?: string) => void
  /** Aufgabenpunkte eintragen (F8); die Note wird daraus berechnet. value null = leeren. */
  setTaskPoints: (courseId: string, assessmentId: string, studentId: string, taskId: string, value: number | null) => void
  setGradeNote: (courseId: string, assessmentId: string, studentId: string, note: string) => void
  setOverride: (courseId: string, studentId: string, o: Override | null) => void
  addStudentNote: (courseId: string, studentId: string, text: string) => void
  removeStudentNote: (courseId: string, studentId: string, noteId: string) => void
  /** Fehlzeit oder fehlende Hausaufgabe eintragen (F16) */
  addEvent: (courseId: string, studentId: string, kind: EventKind, date?: string) => void
  removeEvent: (courseId: string, studentId: string, eventId: string) => void
  /** Mündlichen Eindruck festhalten (F24); ändert keine Note */
  addImpression: (courseId: string, studentId: string, value: ImpressionValue, date?: string) => void
  removeImpression: (courseId: string, studentId: string, impressionId: string) => void

  /** Mündliche Note im Unterricht (F15): landet in der Spalte "Mündlich" des heutigen Tages. */
  quickOral: (courseId: string, studentId: string, points: number) => void

  updateSettings: (patch: Partial<Settings>) => void
}

type Mut = (d: AppData) => void

/** Schülerliste nach der Sortierung des Kurses ordnen. */
function reorder(c: Course) {
  c.students = orderStudents(c.students, c.studentSort, c.studentOrder)
}

/** Noten einer Klausur mit Aufgaben neu berechnen (nach Änderung von Aufgaben oder Notenschlüssel). */
function recomputeTasks(c: Course, assessmentId?: string) {
  for (const a of c.assessments) {
    if (!a.tasks?.length || (assessmentId && a.id !== assessmentId)) continue
    for (const g of Object.values(c.grades[a.id] ?? {})) {
      if (!g.taskPoints) continue
      const p = pointsFromTasks(a, g.taskPoints, c.gradingKey)
      if (p !== g.points) {
        g.points = p
        g.updatedAt = Date.now()
      }
    }
  }
}

/**
 * Wechsel zwischen Viertelnoten und Punkten/Tendenz: gespeicherte Punkte umrechnen, damit jede Note
 * gleich bleibt (2,5 bleibt 2,5), und den passenden Notenschlüssel setzen.
 */
function changeSystem(c: Course, from: GradingSystem) {
  const to = c.system
  for (const col of Object.values(c.grades))
    for (const g of Object.values(col ?? {})) if (g?.points != null) g.points = convertPoints(g.points, from, to)
  for (const o of Object.values(c.overrides)) {
    const p = convertPoints(o.points, from, to)
    o.points = to === 'viertel' ? 18 - 3 * viertelWholeNote(p) : Math.round(p)
  }
  if (c.gradingKey.length !== defaultKey(to).length) c.gradingKey = defaultKey(to)
}

export const useStore = create<State>((set, get) => {
  /** Ändert die Daten unveränderlich (Kopie) und merkt sich den alten Stand fürs Rückgängigmachen. */
  const change = (label: string | null, fn: Mut) => {
    const prev = get().data
    const next = structuredClone(prev)
    fn(next)
    set({ data: next, ...(label ? { undoData: prev, undoLabel: label } : {}) })
    scheduleSave(next)
  }
  /** Ändert einen Kurs. Archivierte Kurse sind nur lesbar (F22), außer mit force. */
  const touch = (d: AppData, courseId: string, fn: (c: Course) => void, force = false) => {
    const c = d.courses.find((x) => x.id === courseId)
    if (!c || (c.archived && !force)) return
    fn(c)
    c.updatedAt = Date.now()
  }

  return {
    data: emptyData(),
    loaded: false,
    saveError: null,
    undoData: null,
    undoLabel: null,

    load: async () => {
      const d = await loadData()
      set({ data: (d && normalizeData(d)) ?? emptyData(), loaded: true, undoData: null, undoLabel: null })
    },
    clear: () => {
      set({ data: emptyData(), loaded: false, undoData: null, undoLabel: null })
    },
    undo: () => {
      const u = get().undoData
      if (!u) return
      set({ data: u, undoData: null, undoLabel: null })
      scheduleSave(u)
    },
    replaceFromSync: (data) => {
      change(null, (d) => Object.assign(d, structuredClone(data)))
      set({ undoData: null, undoLabel: null })
    },
    replaceAll: (data) => change('Daten ersetzt', (d) => Object.assign(d, structuredClone(data))),

    addCourse: (c, students = []) => {
      const id = newId()
      const now = Date.now()
      change('Kurs angelegt', (d) => {
        d.courses.push({
          id,
          system: 'punkte',
          rounding: 'kaufmaennisch',
          categories: [
            { id: newId(), name: 'Schriftlich', weight: 50 },
            { id: newId(), name: 'Mündlich', weight: 50 },
          ],
          students: orderStudents(students.map((s) => ({ id: newId(), ...s }))),
          assessments: [],
          grades: {},
          overrides: {},
          studentNotes: {},
          events: {},
          gradingKey: [...DEFAULT_KEY],
          createdAt: now,
          updatedAt: now,
          ...c,
        })
        const nc = d.courses[d.courses.length - 1]
        if (nc.gradingKey.length !== defaultKey(nc.system).length) nc.gradingKey = defaultKey(nc.system)
        d.settings.lastCourseId = id
      })
      return id
    },
    updateCourse: (id, patch) =>
      change(null, (d) =>
        touch(d, id, (c) => {
          const from = c.system
          Object.assign(c, patch)
          if (patch.system && (from === 'viertel') !== (patch.system === 'viertel')) changeSystem(c, from)
          if (patch.gradingKey || patch.system) recomputeTasks(c)
        }),
      ),
    setArchived: (id, archived) =>
      change(archived ? 'Kurs archiviert' : 'Kurs aus dem Archiv geholt', (d) => touch(d, id, (c) => (c.archived = archived), true)),
    copyCourse: (sourceId, opts) => {
      const src = get().data.courses.find((c) => c.id === sourceId)
      if (!src) return ''
      const id = newId()
      const now = Date.now()
      change('Kurs angelegt', (d) => {
        const catMap = new Map(src.categories.map((c) => [c.id, newId()]))
        const stMap = new Map(src.students.map((s) => [s.id, newId()]))
        d.courses.push({
          id,
          name: opts.name,
          subject: src.subject,
          schoolYear: opts.schoolYear,
          term: opts.term,
          system: src.system,
          rounding: src.rounding,
          categories: src.categories.map((c) => ({ ...c, id: catMap.get(c.id)! })),
          students: opts.withStudents ? src.students.map((s) => ({ ...s, id: stMap.get(s.id)! })) : [],
          ...(opts.withStudents && src.studentSort ? { studentSort: src.studentSort } : {}),
          ...(opts.withStudents && src.studentOrder ? { studentOrder: src.studentOrder.flatMap((x) => stMap.get(x) ?? []) } : {}),
          // Leistungsstruktur ohne Noten, ohne Tagesspalten für mündliche Schnellnoten
          assessments: opts.withAssessments
            ? src.assessments
                .filter((a) => !/^Mündl\. \d/.test(a.title))
                .map((a) => ({ ...a, id: newId(), categoryId: catMap.get(a.categoryId) ?? '', date: '' }))
            : [],
          grades: {},
          overrides: {},
          studentNotes: {},
          events: {},
          gradingKey: [...src.gradingKey],
          createdAt: now,
          updatedAt: now,
        })
        if (opts.archiveSource) {
          const s = d.courses.find((c) => c.id === sourceId)
          if (s) {
            s.archived = true
            s.updatedAt = now
          }
        }
        d.settings.lastCourseId = id
      })
      return id
    },
    deleteCourse: (id) =>
      change('Kurs gelöscht', (d) => {
        d.courses = d.courses.filter((c) => c.id !== id)
        if (d.settings.lastCourseId === id) d.settings.lastCourseId = d.courses[0]?.id
      }),

    addStudents: (courseId, names) =>
      change('Schüler hinzugefügt', (d) =>
        touch(d, courseId, (c) => {
          c.students.push(...names.map((n) => ({ id: newId(), ...n })))
          reorder(c)
        }),
      ),
    updateStudent: (courseId, studentId, patch) =>
      change(null, (d) =>
        touch(d, courseId, (c) => {
          const s = c.students.find((x) => x.id === studentId)
          if (s) Object.assign(s, patch)
          reorder(c)
        }),
      ),
    removeStudent: (courseId, studentId) =>
      change('Schüler entfernt', (d) =>
        touch(d, courseId, (c) => {
          c.students = c.students.filter((s) => s.id !== studentId)
        }),
      ),
    updateStudentList: (courseId, { sort, order, details = {} }) =>
      change('Schülerliste geändert', (d) =>
        touch(d, courseId, (c) => {
          for (const s of c.students) if (details[s.id]) Object.assign(s, details[s.id])
          c.studentSort = sort
          if (order) c.studentOrder = order
          reorder(c)
        }),
      ),

    addAssessment: (courseId, a) => {
      const id = newId()
      change('Leistung angelegt', (d) => touch(d, courseId, (c) => c.assessments.push({ id, ...a })))
      return id
    },
    updateAssessment: (courseId, id, patch) =>
      change(null, (d) =>
        touch(d, courseId, (c) => {
          const a = c.assessments.find((x) => x.id === id)
          if (a) Object.assign(a, patch)
          if (patch.tasks) recomputeTasks(c, id)
        }),
      ),
    removeAssessment: (courseId, id) =>
      change('Leistung gelöscht', (d) =>
        touch(d, courseId, (c) => {
          c.assessments = c.assessments.filter((a) => a.id !== id)
          delete c.grades[id]
        }),
      ),
    moveAssessment: (courseId, from, to) =>
      change(null, (d) =>
        touch(d, courseId, (c) => {
          const [a] = c.assessments.splice(from, 1)
          c.assessments.splice(to, 0, a)
        }),
      ),
    setCategories: (courseId, categories) =>
      change('Gewichtung geändert', (d) =>
        touch(d, courseId, (c) => {
          c.categories = categories
          const ids = new Set(categories.map((x) => x.id))
          for (const a of c.assessments) if (!ids.has(a.categoryId)) a.categoryId = categories[0]?.id ?? ''
        }),
      ),

    setGrade: (courseId, assessmentId, studentId, points, label = 'Note geändert') => {
      // Unveränderte Werte nicht speichern (sonst würde „Rückgängig“ nichts zurücknehmen)
      const cur = get().data.courses.find((c) => c.id === courseId)?.grades[assessmentId]?.[studentId]?.points ?? null
      if (cur === points) return
      change(label, (d) =>
        touch(d, courseId, (c) => {
          const col = (c.grades[assessmentId] ??= {})
          col[studentId] = { ...col[studentId], points, updatedAt: Date.now() }
        }),
      )
    },
    setTaskPoints: (courseId, assessmentId, studentId, taskId, value) =>
      change('Aufgabenpunkte geändert', (d) =>
        touch(d, courseId, (c) => {
          const a = c.assessments.find((x) => x.id === assessmentId)
          if (!a) return
          const col = (c.grades[assessmentId] ??= {})
          const g = (col[studentId] ??= { points: null, updatedAt: Date.now() })
          const tp = { ...(g.taskPoints ?? {}) }
          if (value === null) delete tp[taskId]
          else tp[taskId] = value
          g.taskPoints = tp
          g.points = pointsFromTasks(a, tp, c.gradingKey)
          g.updatedAt = Date.now()
        }),
      ),
    setGradeNote: (courseId, assessmentId, studentId, note) =>
      change(null, (d) =>
        touch(d, courseId, (c) => {
          const col = (c.grades[assessmentId] ??= {})
          col[studentId] = { points: col[studentId]?.points ?? null, note, updatedAt: Date.now() }
        }),
      ),
    setOverride: (courseId, studentId, o) =>
      change('Zeugnisnote geändert', (d) =>
        touch(d, courseId, (c) => {
          if (o) c.overrides[studentId] = o
          else delete c.overrides[studentId]
        }),
      ),
    addStudentNote: (courseId, studentId, text) =>
      change('Notiz gespeichert', (d) =>
        touch(d, courseId, (c) => {
          ;(c.studentNotes[studentId] ??= []).push({ id: newId(), date: todayIso(), text })
        }),
      ),

    removeStudentNote: (courseId, studentId, noteId) =>
      change('Notiz gelöscht', (d) =>
        touch(d, courseId, (c) => {
          c.studentNotes[studentId] = (c.studentNotes[studentId] ?? []).filter((n) => n.id !== noteId)
        }),
      ),
    addEvent: (courseId, studentId, kind, date = todayIso()) => {
      const c = get().data.courses.find((x) => x.id === courseId)
      const st = c?.students.find((x) => x.id === studentId)
      change(`${st?.firstName ?? 'Schüler'}: ${EVENT_LABELS[kind]}`, (d) =>
        touch(d, courseId, (cc) => {
          ;((cc.events ??= {})[studentId] ??= []).push({ id: newId(), date, kind })
        }),
      )
    },
    removeEvent: (courseId, studentId, eventId) =>
      change('Eintrag gelöscht', (d) =>
        touch(d, courseId, (c) => {
          if (c.events?.[studentId]) c.events[studentId] = c.events[studentId].filter((e) => e.id !== eventId)
        }),
      ),
    addImpression: (courseId, studentId, value, date = todayIso()) => {
      const st = get().data.courses.find((x) => x.id === courseId)?.students.find((x) => x.id === studentId)
      change(`${st?.firstName ?? 'Schüler'}: Eindruck ${impressionSymbol(value)}`, (d) =>
        touch(d, courseId, (c) => {
          const list = ((c.impressions ??= {})[studentId] ??= [])
          list.push({ id: newId(), date, value })
          list.sort((x, y) => x.date.localeCompare(y.date))
        }),
      )
    },
    removeImpression: (courseId, studentId, impressionId) =>
      change('Eindruck gelöscht', (d) =>
        touch(d, courseId, (c) => {
          if (c.impressions?.[studentId]) c.impressions[studentId] = c.impressions[studentId].filter((i) => i.id !== impressionId)
        }),
      ),

    quickOral: (courseId, studentId, points) => {
      const c = get().data.courses.find((x) => x.id === courseId)
      if (!c) return
      const date = todayIso()
      // Zweite Note am selben Tag ersetzt die erste nicht, sondern kommt in eine weitere Tagesspalte
      const todays = c.assessments.filter((x) => x.type === 'Mündlich' && x.date === date)
      const a = todays.find((x) => c.grades[x.id]?.[studentId]?.points == null)
      const oralCat = c.categories.find((x) => /münd/i.test(x.name)) ?? c.categories[c.categories.length - 1]
      const st = c.students.find((x) => x.id === studentId)
      const shown = c.system === 'punkte' ? `${deNumber(points)} P.` : formatGrade(points, c.system)
      change(`${st?.firstName ?? 'Note'}: ${shown} gespeichert`, (d) =>
        touch(d, courseId, (cc) => {
          let id = a?.id
          if (!id) {
            id = newId()
            const [, m, day] = date.split('-')
            const n = todays.length + 1
            cc.assessments.push({ id, title: `Mündl. ${day}.${m}.${n > 1 ? ` (${n})` : ''}`, type: 'Mündlich', categoryId: oralCat?.id ?? '', date, factor: 1 })
          }
          const col = (cc.grades[id] ??= {})
          col[studentId] = { ...col[studentId], points, updatedAt: Date.now() }
        }),
      )
    },

    updateSettings: (patch) => change(null, (d) => Object.assign(d.settings, patch)),
  }
})

let saveTimer: ReturnType<typeof setTimeout> | undefined
let pending: AppData | null = null
function scheduleSave(d: AppData) {
  pending = d
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => void flushSave(), 300)
}
/** Ausstehende Änderungen sofort speichern (z. B. vor dem Sperren). */
export async function flushSave() {
  clearTimeout(saveTimer)
  const d = pending
  pending = null
  if (!d) return
  try {
    await saveData(d)
    if (useStore.getState().saveError) useStore.setState({ saveError: null })
  } catch {
    // Nicht verlieren: beim nächsten Mal erneut versuchen und deutlich warnen
    pending = pending ?? d
    useStore.setState({ saveError: 'Speichern auf diesem Gerät fehlgeschlagen. Bitte die App nicht schließen und eine Sicherungsdatei speichern.' })
    saveTimer = setTimeout(() => void flushSave(), 5000)
  }
}

// Beim Schließen oder Wechseln der App ausstehende Änderungen sofort speichern
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => void flushSave())
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void flushSave()
  })
}
