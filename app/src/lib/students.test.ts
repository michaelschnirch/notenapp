import { describe, expect, it, vi } from 'vitest'
import { finalGrade, orderStudents, totalAverage } from './calc'
import { buildGradeTable } from './export'
import { normalizeData } from './files'
import { impressionSummary } from './impressions'
import { parseStudentList } from './importStudents'
import type { AppData, Course, Impression, Student } from './model'
import { differs, flatten, merge, restoreMissing, unflatten } from './sync/merge'

vi.mock('./storage', () => ({ loadData: async () => null, saveData: async () => {} }))
const { useStore } = await import('./store')

const st = () => useStore.getState()
const get = (id: string): Course => st().data.courses.find((x) => x.id === id)!
const names = (list: Student[]) => list.map((s) => s.lastName)
const newCourse = () =>
  st().addCourse({ name: 'M1', subject: 'Mathe', schoolYear: '2026/27', term: 1 }, [
    { lastName: 'Adler', firstName: 'Anna', gender: 'w', className: '10a' },
    { lastName: 'Berg', firstName: 'Ben', gender: 'm', className: '9b' },
    { lastName: 'Cem', firstName: 'Can' },
    { lastName: 'Dorn', firstName: 'Dana', gender: 'w', className: '9b' },
  ])

describe('Schülerliste sortieren (F23)', () => {
  it('nach Geschlecht und Klasse, bei Gleichstand alphabetisch, ohne Angabe am Ende', () => {
    const list = get(newCourse()).students
    expect(names(orderStudents(list, 'gender'))).toEqual(['Adler', 'Dorn', 'Berg', 'Cem'])
    expect(names(orderStudents(list, 'class'))).toEqual(['Berg', 'Dorn', 'Adler', 'Cem']) // 9b vor 10a
    expect(names(orderStudents(list))).toEqual(['Adler', 'Berg', 'Cem', 'Dorn'])
  })
  it('merkt sich die eigene Reihenfolge; neue Schüler kommen ans Ende; der Export folgt ihr', () => {
    const id = newCourse()
    const order = [...get(id).students].reverse().map((s) => s.id)
    st().updateStudentList(id, { sort: 'manual', order })
    st().addStudents(id, [{ lastName: 'Abel', firstName: 'Ada' }])
    expect(names(get(id).students)).toEqual(['Dorn', 'Cem', 'Berg', 'Adler', 'Abel'])
    expect(buildGradeTable(get(id)).rows.map((r) => r[1])).toEqual(['Dorn', 'Cem', 'Berg', 'Adler', 'Abel'])
    st().updateStudentList(id, { sort: 'name', order })
    expect(names(get(id).students)).toEqual(['Abel', 'Adler', 'Berg', 'Cem', 'Dorn'])
    st().updateStudentList(id, { sort: 'manual', order })
    expect(names(get(id).students)).toEqual(['Dorn', 'Cem', 'Berg', 'Adler', 'Abel'])
    const nid = st().copyCourse(id, { name: 'M1', schoolYear: '2026/27', term: 2, withStudents: true, withAssessments: false })
    st().addStudents(nid, [{ lastName: 'Aal', firstName: 'A' }])
    expect(names(get(nid).students)).toEqual(['Dorn', 'Cem', 'Berg', 'Adler', 'Aal', 'Abel'])
  })
  it('trägt Klasse und Geschlecht ein und löscht sie wieder', () => {
    const id = newCourse()
    const cem = get(id).students[2].id
    st().updateStudentList(id, { sort: 'class', details: { [cem]: { gender: 'm', className: '8c' } } })
    expect(get(id).students[0]).toMatchObject({ lastName: 'Cem', gender: 'm', className: '8c' })
    st().updateStudentList(id, { sort: 'class', details: { [cem]: { gender: undefined, className: undefined } } })
    expect(names(get(id).students).at(-1)).toBe('Cem')
  })
})

describe('Import mit Klasse und Geschlecht', () => {
  const anna = { lastName: 'Müller', firstName: 'Anna', className: '10a', gender: 'w' }
  it('erkennt die Spalten mit und ohne Kopfzeile', () => {
    expect(parseStudentList('Klasse\tNachname\tVorname\tGeschlecht\n10a\tMüller\tAnna\tweiblich')).toEqual([anna])
    expect(parseStudentList('Müller;Anna;w;10a')).toEqual([anna])
    expect(parseStudentList('Müller, Anna\t10a\tw')).toEqual([anna])
    expect(parseStudentList('Name\tKlasse\nMüller, Anna\t10a')).toEqual([{ lastName: 'Müller', firstName: 'Anna', className: '10a' }])
  })
  it('lässt Lücken zu und verwechselt Namen nicht mit Angaben', () => {
    expect(parseStudentList('Berg\tBen\t9b\nCem\tCan\t')).toEqual([
      { lastName: 'Berg', firstName: 'Ben', className: '9b' },
      { lastName: 'Cem', firstName: 'Can' },
    ])
    expect(parseStudentList('Berg\tBen\nCem\tD')).toEqual([{ lastName: 'Berg', firstName: 'Ben' }, { lastName: 'Cem', firstName: 'D' }])
  })
})

describe('Mündlicher Eindruck (F24)', () => {
  it('ändert weder Durchschnitt noch Zeugnisnote und steht nicht im Export', () => {
    const id = newCourse()
    const s = get(id).students[0].id
    st().quickOral(id, s, 9)
    const before = { avg: totalAverage(get(id), s), fg: finalGrade(get(id), s), table: buildGradeTable(get(id)), grades: get(id).grades }
    st().addImpression(id, s, -2)
    st().addImpression(id, s, 2, '2026-10-01')
    st().addImpression(id, s, 2, '2026-10-01')
    const c = get(id)
    expect({ avg: totalAverage(c, s), fg: finalGrade(c, s), table: buildGradeTable(c), grades: c.grades }).toEqual(before)
    expect(c.impressions![s].map((i) => i.value)).toEqual([2, 2, -2]) // nach Datum
    st().undo()
    expect(get(id).impressions![s].map((i) => i.value)).toEqual([2, -2])
    st().removeImpression(id, s, get(id).impressions![s][0].id)
    expect(get(id).impressions![s].map((i) => i.value)).toEqual([-2])
  })
  it('fasst zu einer Tendenz zusammen, nach beiden Seiten gleich gerundet', () => {
    const l = (...v: number[]) => v.map((value, i) => ({ id: String(i), date: '', value })) as Impression[]
    expect(impressionSummary([])).toBeNull()
    expect(impressionSummary(l(2, 1, 1, -1))).toEqual({ value: 1, count: 4, detail: '++ 1× · + 2× · − 1×' })
    expect(impressionSummary(l(1, 0))!.value).toBe(1)
    expect(impressionSummary(l(-1, 0))!.value).toBe(-1)
    expect(Object.is(impressionSummary(l(-1, 1, 0))!.value, 0)).toBe(true)
  })
})

describe('Laden und Abgleich', () => {
  const full = () => {
    const id = newCourse()
    st().updateStudentList(id, { sort: 'manual', order: [...get(id).students].reverse().map((s) => s.id) })
    st().addImpression(id, get(id).students[0].id, 1)
    return structuredClone({ ...st().data, courses: [get(id)] }) as AppData
  }
  it('behält alle neuen Angaben beim Zerlegen, Zusammensetzen und Laden', () => {
    const d = full()
    const back = unflatten(flatten(d), d.settings).courses[0]
    expect(back.students).toEqual(d.courses[0].students)
    expect(back.impressions).toEqual(d.courses[0].impressions)
    const loaded = normalizeData(structuredClone(d))!.courses[0]
    expect(loaded).toMatchObject({ students: d.courses[0].students, impressions: d.courses[0].impressions, studentSort: 'manual' })
  })
  it('entfernt ungültige Werte beim Laden', () => {
    const d = full()
    const c = d.courses[0]
    const s = c.students[0]
    Object.assign(s, { gender: 'x' })
    Object.assign(c, { studentSort: 'quatsch', studentOrder: 5 })
    c.impressions![s.id].push({ id: 'z', date: '', value: 7 as never })
    const l = normalizeData(d)!.courses[0]
    expect(l.students[0].gender).toBeUndefined()
    expect(l.studentSort).toBeUndefined()
    expect(l.impressions![s.id]).toHaveLength(1)
  })
  it('eine alte App-Version löscht die neuen Angaben nicht', () => {
    const d = full()
    const base = flatten(d)
    // Alte Version: kennt die Einträge nicht, ändert aber einen Namen
    const sid = d.courses[0].students.find((s) => s.gender)!.id
    const old = Object.fromEntries(
      Object.entries(base)
        .filter(([k]) => !/\/(i|students)\//.test(k))
        .map(([k, v]) => [k, /\/s\//.test(k) ? { lastName: (v as Student).lastName, firstName: k.endsWith(sid) ? 'Neu' : (v as Student).firstName } : v]),
    )
    const r = merge(base, base, restoreMissing(base, old))
    const c = unflatten(r.merged, d.settings).courses[0]
    expect(r.conflicts).toEqual([])
    expect(c.impressions).toEqual(d.courses[0].impressions)
    expect(names(c.students)).toEqual(names(d.courses[0].students))
    expect(c.students.find((s) => s.id === sid)).toEqual({ ...d.courses[0].students.find((s) => s.id === sid), firstName: 'Neu' })
    // Kurs auf dem alten Gerät gelöscht: bleibt gelöscht
    expect(restoreMissing(base, {})).toEqual({})
  })
  it('lädt auch eine reine Umsortierung hoch', () => {
    const d = full()
    const a = structuredClone(flatten(d))
    d.courses[0].studentOrder!.reverse()
    expect(differs(a, flatten(d))).toBe(true)
    expect(differs(a, structuredClone(a))).toBe(false)
  })
})
