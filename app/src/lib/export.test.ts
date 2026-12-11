import { describe, expect, it } from 'vitest'
import { buildGradeTable } from './export'
import { DEFAULT_KEY } from './grading'
import type { Course } from './model'

const c: Course = {
  id: 'k', name: 'M1', subject: 'Mathe', schoolYear: '2026/27', term: 1, system: 'punkte', rounding: 'kaufmaennisch',
  categories: [{ id: 's', name: 'Schriftlich', weight: 100 }],
  students: [{ id: 'a', lastName: 'Adler', firstName: 'Anna' }],
  assessments: [{ id: 'k1', title: 'Klausur 1', type: 'Klausur', categoryId: 's', date: '2026-10-01', factor: 2 }],
  grades: { k1: { a: { points: 11, updatedAt: 0 } } },
  overrides: { a: { points: 12, reason: 'Steigerung' } }, studentNotes: {}, gradingKey: DEFAULT_KEY, createdAt: 0, updatedAt: 0,
}

describe('Export-Tabelle', () => {
  it('enthält Noten, Durchschnitte, Zeugnisnote und Begründung', () => {
    const t = buildGradeTable(c, true)
    expect(t.head[3]).toBe('Klausur 1 (01.10.2026, ×2)')
    expect(t.rows[0]).toEqual([1, 'Adler', 'Anna', 11, 11, 11, 12, 'Steigerung'])
    expect(buildGradeTable({ ...c, system: 'noten' })).toMatchObject({ rows: [[1, 'Adler', 'Anna', '2', '2,0', '2,0', '2+', 'Steigerung']] })
  })
})

describe('Daten laden', () => {
  it('behält halbe Punkte und verwirft ungültige', async () => {
    const { normalizeData } = await import('./files')
    const d = normalizeData({
      version: 1,
      settings: {},
      courses: [{ ...c, grades: { k1: { a: { points: 9.5, updatedAt: 0 }, b: { points: 9.3, updatedAt: 0 } } } }],
    })
    expect(d?.courses[0].grades.k1.a.points).toBe(9.5)
    expect(d?.courses[0].grades.k1.b).toBeUndefined()
  })
})

describe('Elterngespräch-PDF', () => {
  it('wird erzeugt', async () => {
    const { makeStudentPdf } = await import('./export')
    const doc = await makeStudentPdf(
      { ...c, assessments: [...c.assessments, { id: 't', title: 'Test', type: 'Test', categoryId: 's', date: '2026-11-01', factor: 1 }], grades: { ...c.grades, t: { a: { points: 9.5, updatedAt: 0 } } }, events: { a: [{ id: 'e', date: '2026-11-02', kind: 'fehlt-u' }] } },
      'a',
    )
    expect(doc).not.toBeNull()
    expect(doc!.getNumberOfPages()).toBe(1)
  })
})
