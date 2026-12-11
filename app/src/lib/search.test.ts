import { describe, expect, it } from 'vitest'
import { search } from '../components/GlobalSearch'
import { DEFAULT_KEY } from './grading'
import type { Course } from './model'

const c = (id: string, archived = false): Course => ({
  id, name: `Kurs ${id}`, subject: 'Deutsch', schoolYear: '2026/27', term: 1, system: 'punkte', rounding: 'kaufmaennisch',
  categories: [], students: [{ id: 's1', lastName: 'Öztürk', firstName: 'Leonie' }],
  assessments: [{ id: 'a1', title: 'Klausur 1', type: 'Klausur', categoryId: '', date: '', factor: 2 }],
  grades: {}, overrides: {}, studentNotes: {}, gradingKey: DEFAULT_KEY, createdAt: 0, updatedAt: 0, archived,
})

describe('Suche', () => {
  it('findet Schüler ohne Umlaute und Groß/klein, aktuelle Kurse zuerst', () => {
    const r = search([c('alt', true), c('neu')], 'oztu leo')
    expect(r.map((h) => [h.kind, h.courseId])).toEqual([['schueler', 'neu'], ['schueler', 'alt']])
  })
  it('findet Kurse und Leistungen', () => {
    expect(search([c('x')], 'klausur')[0]).toMatchObject({ kind: 'leistung', id: 'a1' })
    expect(search([c('x')], 'deutsch')[0]).toMatchObject({ kind: 'kurs' })
    expect(search([c('x')], '  ')).toEqual([])
  })
})
