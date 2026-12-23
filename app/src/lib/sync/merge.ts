// Abgleich zwischen Geräten (T6): Drei-Wege-Zusammenführung.
// Die Daten werden in kleine Einträge zerlegt (eine Note, ein Schüler, eine Leistung …).
// Verglichen wird mit dem Stand des letzten Abgleichs ("Basis"):
//  - nur hier geändert  → unsere Version
//  - nur dort geändert  → deren Version
//  - beide gleich geändert → egal
//  - beide verschieden geändert → Konflikt: die neuere Änderung gilt vorläufig,
//    der Konflikt wird angezeigt und kann von Hand entschieden werden (nie still überschrieben).
import { orderStudents } from '../calc'
import type { AppData, Assessment, Course, Grade, Impression, Override, Student, StudentEvent, StudentNote, StudentSort } from '../model'

export type Flat = Record<string, unknown>

type CourseMeta = Pick<
  Course,
  'name' | 'subject' | 'schoolYear' | 'term' | 'system' | 'rounding' | 'gradingKey' | 'categories' | 'createdAt' | 'archived'
>
type AssessmentEntry = Omit<Assessment, 'id'>
/** Sortierung der Schülerliste. Schlüssel endet auf „/order“: wie die Spaltenreihenfolge nie ein Konflikt. */
interface StudentOrderEntry {
  sort?: StudentSort
  ids?: string[]
}

/** Aufbau der Sync-Datei. 2 = mit Sortierung, Klasse, Geschlecht und mündlichen Eindrücken. */
export const SYNC_SCHEMA = 2

const studentEntry = (s: Omit<Student, 'id'>): Omit<Student, 'id'> => ({
  lastName: s.lastName,
  firstName: s.firstName,
  ...(s.gender ? { gender: s.gender } : {}),
  ...(s.className ? { className: s.className } : {}),
})

/** AppData → flache Einträge. Geräte-Einstellungen werden nicht abgeglichen. */
export function flatten(d: AppData): Flat {
  const f: Flat = {}
  for (const c of d.courses) {
    const p = `c/${c.id}`
    const meta: CourseMeta = {
      name: c.name,
      subject: c.subject,
      schoolYear: c.schoolYear,
      term: c.term,
      system: c.system,
      rounding: c.rounding,
      gradingKey: c.gradingKey,
      categories: c.categories,
      createdAt: c.createdAt,
      ...(c.archived ? { archived: true } : {}),
    }
    f[`${p}/meta`] = meta
    f[`${p}/order`] = c.assessments.map((a) => a.id)
    for (const s of c.students) f[`${p}/s/${s.id}`] = studentEntry(s)
    if (c.studentSort || c.studentOrder)
      f[`${p}/students/order`] = { sort: c.studentSort, ids: c.studentOrder } satisfies StudentOrderEntry
    for (const a of c.assessments) {
      const { id, ...rest } = a
      f[`${p}/a/${id}`] = rest
    }
    for (const [aid, col] of Object.entries(c.grades))
      for (const [sid, g] of Object.entries(col)) if (g.points !== null || g.note) f[`${p}/g/${aid}/${sid}`] = g
    for (const [sid, o] of Object.entries(c.overrides)) f[`${p}/o/${sid}`] = o
    for (const [sid, list] of Object.entries(c.studentNotes ?? {}))
      for (const n of list) f[`${p}/n/${sid}/${n.id}`] = { date: n.date, text: n.text }
    for (const [sid, list] of Object.entries(c.events ?? {}))
      for (const e of list) f[`${p}/e/${sid}/${e.id}`] = { date: e.date, kind: e.kind }
    for (const [sid, list] of Object.entries(c.impressions ?? {}))
      for (const i of list) f[`${p}/i/${sid}/${i.id}`] = { date: i.date, value: i.value }
  }
  return f
}

/** Flache Einträge → AppData (Einstellungen kommen vom eigenen Gerät). */
export function unflatten(f: Flat, settings: AppData['settings'], courseOrder: string[] = []): AppData {
  const courses = new Map<string, Course>()
  const get = (cid: string): Course | undefined => courses.get(cid)
  // zuerst alle Kurse mit Stammdaten
  for (const [k, v] of Object.entries(f)) {
    const m = k.match(/^c\/([^/]+)\/meta$/)
    if (!m) continue
    courses.set(m[1], {
      id: m[1],
      ...(v as CourseMeta),
      updatedAt: (v as CourseMeta).createdAt,
      students: [],
      assessments: [],
      grades: {},
      overrides: {},
      studentNotes: {},
      events: {},
    })
  }
  const assessments = new Map<string, Map<string, Assessment>>()
  for (const [k, v] of Object.entries(f)) {
    const parts = k.split('/')
    const c = get(parts[1])
    if (!c) continue
    switch (parts[2]) {
      case 's':
        c.students.push({ id: parts[3], ...(v as Omit<Student, 'id'>) })
        break
      case 'a': {
        const m = assessments.get(c.id) ?? new Map()
        m.set(parts[3], { id: parts[3], ...(v as AssessmentEntry) })
        assessments.set(c.id, m)
        break
      }
      case 'g':
        ;(c.grades[parts[3]] ??= {})[parts[4]] = v as Grade
        break
      case 'o':
        c.overrides[parts[3]] = v as Override
        break
      case 'n':
        ;(c.studentNotes[parts[3]] ??= []).push({ id: parts[4], ...(v as Omit<StudentNote, 'id'>) })
        break
      case 'e':
        ;((c.events ??= {})[parts[3]] ??= []).push({ id: parts[4], ...(v as Omit<StudentEvent, 'id'>) })
        break
      case 'i':
        ;((c.impressions ??= {})[parts[3]] ??= []).push({ id: parts[4], ...(v as Omit<Impression, 'id'>) })
        break
      case 'students': {
        const o = v as StudentOrderEntry
        if (o.sort) c.studentSort = o.sort
        if (o.ids) c.studentOrder = o.ids
        break
      }
    }
  }
  for (const c of courses.values()) {
    c.students = orderStudents(c.students, c.studentSort, c.studentOrder)
    const m = assessments.get(c.id) ?? new Map<string, Assessment>()
    const order = (f[`c/${c.id}/order`] as string[] | undefined) ?? []
    const seen = new Set<string>()
    for (const id of order) {
      const a = m.get(id)
      if (a && !seen.has(id)) {
        c.assessments.push(a)
        seen.add(id)
      }
    }
    // neue Leistungen, die in keiner Reihenfolge stehen, nach Datum hinten anhängen
    const rest = [...m.values()].filter((a) => !seen.has(a.id)).sort((x, y) => x.date.localeCompare(y.date))
    c.assessments.push(...rest)
    for (const list of Object.values(c.studentNotes)) list.sort((x, y) => x.date.localeCompare(y.date))
    for (const list of Object.values(c.events ?? {})) list.sort((x, y) => x.date.localeCompare(y.date))
    for (const list of Object.values(c.impressions ?? {})) list.sort((x, y) => x.date.localeCompare(y.date))
  }
  const list = [...courses.values()]
  const pos = (id: string) => {
    const i = courseOrder.indexOf(id)
    return i < 0 ? Number.MAX_SAFE_INTEGER : i
  }
  list.sort((a, b) => pos(a.id) - pos(b.id) || a.createdAt - b.createdAt)
  return { version: 1, courses: list, settings }
}

export interface Conflict {
  key: string
  mine: unknown
  theirs: unknown
  /** welche Version vorläufig gilt */
  kept: 'mine' | 'theirs'
}

export interface MergeResult {
  merged: Flat
  conflicts: Conflict[]
  /** Einträge, die von der anderen Seite übernommen wurden */
  pulled: number
  /** Einträge, die von dieser Seite neu sind */
  pushed: number
}

/** Gleichheit ohne Zeitstempel: dieselbe Note, zu verschiedenen Zeiten eingetragen, ist kein Konflikt. */
const strip = (_k: string, v: unknown) => (_k === 'updatedAt' ? undefined : v)
const same = (a: unknown, b: unknown) => JSON.stringify(a, strip) === JSON.stringify(b, strip)
const stamp = (v: unknown): number => {
  if (v && typeof v === 'object') {
    const o = v as { updatedAt?: number }
    if (typeof o.updatedAt === 'number') return o.updatedAt
  }
  return 0
}

/** Drei-Wege-Zusammenführung. `mineNewer` entscheidet Konflikte ohne Zeitstempel. */
export function merge(base: Flat, mine: Flat, theirs: Flat, mineNewer = true): MergeResult {
  const merged: Flat = {}
  const conflicts: Conflict[] = []
  let pulled = 0
  let pushed = 0
  const keys = new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)])
  for (const k of keys) {
    const b = base[k]
    const m = mine[k]
    const t = theirs[k]
    const mChanged = !same(b, m)
    const tChanged = !same(b, t)
    let result: unknown
    if (!mChanged && !tChanged) result = m
    else if (mChanged && !tChanged) {
      result = m
      pushed++
    } else if (!mChanged && tChanged) {
      result = t
      pulled++
    } else if (same(m, t)) result = m
    else if (k.endsWith('/order')) {
      // Reihenfolge: kein echter Konflikt, unsere Reihenfolge gilt, fehlende werden ergänzt
      result = m ?? t
    } else {
      // echter Konflikt. Löschen gegen Ändern: die geänderte Version bleibt (nichts geht verloren).
      let kept: 'mine' | 'theirs'
      if (m === undefined) kept = 'theirs'
      else if (t === undefined) kept = 'mine'
      else {
        const sm = stamp(m)
        const st = stamp(t)
        kept = sm !== st ? (sm > st ? 'mine' : 'theirs') : mineNewer ? 'mine' : 'theirs'
      }
      result = kept === 'mine' ? m : t
      conflicts.push({ key: k, mine: m, theirs: t, kept })
      if (kept === 'theirs') pulled++
      else pushed++
    }
    if (result !== undefined) merged[k] = result
  }
  // Ein Kurs wurde auf einer Seite gelöscht, auf der anderen aber weiter bearbeitet:
  // dann bleibt der Kurs vollständig erhalten (Version der Seite, die ihn noch hat).
  for (const k of Object.keys(merged)) {
    const cid = k.split('/')[1]
    const metaKey = `c/${cid}/meta`
    if (metaKey in merged) continue
    const source = metaKey in theirs ? theirs : metaKey in mine ? mine : null
    if (!source) continue
    for (const [sk, sv] of Object.entries(source)) if (sk.startsWith(`c/${cid}/`) && !(sk in merged)) merged[sk] = sv
  }
  // Kurs ganz gelöscht (Stammdaten weg und keine Konflikte) → alle Einträge entfernen
  for (const k of Object.keys(merged)) {
    const cid = k.split('/')[1]
    if (!(`c/${cid}/meta` in merged)) delete merged[k]
  }
  return { merged, conflicts, pulled, pushed }
}

/**
 * Ältere App-Versionen kennen Sortierung, Klasse, Geschlecht und Eindrücke nicht und lassen sie beim Hochladen weg.
 * Das ist kein Löschen: für eine Datei von so einem Gerät gilt dafür der Stand des letzten Abgleichs.
 */
export function restoreMissing(base: Flat, theirs: Flat): Flat {
  const out = { ...theirs }
  for (const [k, v] of Object.entries(base)) {
    const [, cid, kind] = k.split('/')
    if (!(`c/${cid}/meta` in theirs)) continue
    if (kind === 'i' || kind === 'students') out[k] ??= v
    else if (kind === 's' && out[k]) {
      const { gender, className } = v as Student
      out[k] = studentEntry({ gender, className, ...(out[k] as Student) })
    }
  }
  return out
}

/** Unterscheiden sich zwei Stände überhaupt, auch nur in einer Reihenfolge? Entscheidet, ob hochgeladen wird. */
export function differs(a: Flat, b: Flat): boolean {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].some((k) => !same(a[k], b[k]))
}

/** Anzahl der Einträge, die sich seit dem letzten Abgleich geändert haben (für "3 Änderungen ausstehend"). */
export function countChanges(base: Flat, mine: Flat): number {
  let n = 0
  const keys = new Set([...Object.keys(base), ...Object.keys(mine)])
  for (const k of keys) if (!k.endsWith('/order') && !same(base[k], mine[k])) n++
  return n
}

/** Verständliche Beschreibung eines Konflikts für die Anzeige. */
export function describeConflict(key: string, data: AppData): string {
  const [, cid, kind, a, b] = key.split('/')
  const c = data.courses.find((x) => x.id === cid)
  const cname = c?.name ?? 'Kurs'
  const student = (id: string) => {
    const s = c?.students.find((x) => x.id === id)
    return s ? `${s.firstName} ${s.lastName}` : 'Schüler'
  }
  switch (kind) {
    case 'meta':
      return `${cname}: Kurs-Einstellungen`
    case 's':
      return `${cname}: Angaben zu ${student(a)}`
    case 'a':
      return `${cname}: Leistung „${c?.assessments.find((x) => x.id === a)?.title ?? '?'}“`
    case 'g':
      return `${cname}: Note von ${student(b)} in „${c?.assessments.find((x) => x.id === a)?.title ?? '?'}“`
    case 'o':
      return `${cname}: Zeugnisnote von ${student(a)}`
    case 'n':
      return `${cname}: Notiz zu ${student(a)}`
    case 'e':
      return `${cname}: Fehlzeit/Hausaufgabe von ${student(a)}`
    case 'i':
      return `${cname}: Mündlicher Eindruck von ${student(a)}`
    default:
      return cname
  }
}
