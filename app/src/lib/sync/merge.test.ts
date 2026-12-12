import { describe, expect, it } from 'vitest'
import { DEFAULT_KEY } from '../grading'
import type { AppData, Course } from '../model'
import { countChanges, flatten, merge, unflatten } from './merge'

const course = (): Course => ({
  id: 'k', name: 'M1', subject: 'Mathe', schoolYear: '2026/27', term: 1, system: 'punkte', rounding: 'kaufmaennisch',
  categories: [{ id: 's', name: 'Schriftlich', weight: 100 }],
  students: [{ id: 'a', lastName: 'Adler', firstName: 'Anna' }, { id: 'b', lastName: 'Berg', firstName: 'Ben' }],
  assessments: [
    { id: 'k1', title: 'Klausur 1', type: 'Klausur', categoryId: 's', date: '2026-10-01', factor: 2 },
    { id: 'k2', title: 'Klausur 2', type: 'Klausur', categoryId: 's', date: '2026-11-01', factor: 2 },
  ],
  grades: { k1: { a: { points: 10, updatedAt: 1 }, b: { points: 5, updatedAt: 1 } } },
  overrides: {}, studentNotes: {}, events: {}, gradingKey: DEFAULT_KEY, createdAt: 0, updatedAt: 0,
})
const data = (c = course()): AppData => ({ version: 1, courses: [c], settings: { colorCoding: true, theme: 'system' } })
const S = data().settings

describe('Zerlegen und Zusammensetzen', () => {
  it('ergibt wieder dieselben Daten', () => {
    const d = data()
    expect(unflatten(flatten(d), S)).toEqual(d)
  })
  it('gleicht Fehlzeiten, Hausaufgaben und Archiv mit ab', () => {
    const c = course()
    c.archived = true
    c.events = { a: [{ id: 'e1', date: '2026-11-02', kind: 'fehlt-u' }, { id: 'e2', date: '2026-11-03', kind: 'hausaufgabe' }] }
    expect(unflatten(flatten(data(c)), S)).toEqual(data(c))
  })
})

describe('Drei-Wege-Abgleich', () => {
  it('übernimmt Änderungen beider Geräte an verschiedenen Stellen', () => {
    const base = flatten(data())
    const a = course(); a.grades.k1.a = { points: 12, updatedAt: 5 }
    const b = course(); b.grades.k1.b = { points: 7, updatedAt: 6 }; b.students.push({ id: 'c', lastName: 'Cem', firstName: 'Can' })
    const r = merge(base, flatten(data(a)), flatten(data(b)))
    expect(r.conflicts).toEqual([])
    const m = unflatten(r.merged, S).courses[0]
    expect(m.grades.k1.a.points).toBe(12)
    expect(m.grades.k1.b.points).toBe(7)
    expect(m.students.map((s) => s.id)).toEqual(['a', 'b', 'c'])
    expect(r.pulled).toBe(2)
    expect(r.pushed).toBe(1)
  })
  it('meldet einen Konflikt, wenn dieselbe Note verschieden geändert wurde, und nimmt die neuere', () => {
    const base = flatten(data())
    const a = course(); a.grades.k1.a = { points: 12, updatedAt: 5 }
    const b = course(); b.grades.k1.a = { points: 13, updatedAt: 9 }
    const r = merge(base, flatten(data(a)), flatten(data(b)))
    expect(r.conflicts).toHaveLength(1)
    expect(r.conflicts[0]).toMatchObject({ key: 'c/k/g/k1/a', kept: 'theirs' })
    expect(unflatten(r.merged, S).courses[0].grades.k1.a.points).toBe(13)
  })
  it('löscht, was nur auf einer Seite gelöscht wurde', () => {
    const base = flatten(data())
    const a = course(); a.assessments = a.assessments.filter((x) => x.id !== 'k2')
    const r = merge(base, flatten(data(a)), base)
    expect(unflatten(r.merged, S).courses[0].assessments.map((x) => x.id)).toEqual(['k1'])
  })
  it('behält einen gelöschten Kurs, wenn das andere Gerät ihn noch bearbeitet hat', () => {
    const base = flatten(data())
    const mine: AppData = { ...data(), courses: [] }
    const b = course(); b.grades.k1.a = { points: 14, updatedAt: 9 }
    const r = merge(base, flatten(mine), flatten(data(b)))
    const m = unflatten(r.merged, S).courses
    expect(m).toHaveLength(1)
    expect(m[0].students).toHaveLength(2)
    expect(m[0].grades.k1.a.points).toBe(14)
  })
  it('löscht einen Kurs überall, wenn die andere Seite nichts geändert hat', () => {
    const base = flatten(data())
    const r = merge(base, flatten({ ...data(), courses: [] }), base)
    expect(Object.keys(r.merged)).toEqual([])
  })
  it('ergänzt neue Leistungen der anderen Seite in der Reihenfolge', () => {
    const base = flatten(data())
    const a = course(); a.assessments.reverse()
    const b = course(); b.assessments.push({ id: 'k3', title: 'Test', type: 'Test', categoryId: 's', date: '2026-12-01', factor: 1 })
    const r = merge(base, flatten(data(a)), flatten(data(b)))
    expect(unflatten(r.merged, S).courses[0].assessments.map((x) => x.id)).toEqual(['k2', 'k1', 'k3'])
  })
  it('sieht dieselbe Note zu verschiedenen Zeiten nicht als Konflikt', () => {
    const base = flatten(data())
    const a = course(); a.grades.k1.a = { points: 12, updatedAt: 5 }; a.updatedAt = 5
    const b = course(); b.grades.k1.a = { points: 12, updatedAt: 9 }; b.updatedAt = 9
    expect(merge(base, flatten(data(a)), flatten(data(b))).conflicts).toEqual([])
  })
  it('zählt ausstehende Änderungen', () => {
    const base = flatten(data())
    const a = course(); a.grades.k1.a = { points: 12, updatedAt: 5 }; a.name = 'M1 neu'
    expect(countChanges(base, flatten(data(a)))).toBe(2)
  })
})
