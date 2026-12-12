import { describe, expect, it } from 'vitest'
import { DEFAULT_KEY, formatAverage, formatGrade, noteToPoints, parseGradeInput, percentToPoints, pointsToNote } from './grading'
import { assessmentStats, categoryAverage, finalGrade, roundPoints, totalAverage } from './calc'
import { parseStudentList } from './importStudents'
import type { Course } from './model'

function course(): Course {
  return {
    id: 'k',
    name: 'Mathe J1',
    subject: 'Mathematik',
    schoolYear: '2026/27',
    term: 1,
    system: 'punkte',
    rounding: 'kaufmaennisch',
    categories: [
      { id: 's', name: 'Schriftlich', weight: 50 },
      { id: 'm', name: 'Mündlich', weight: 50 },
    ],
    students: [
      { id: 'a', lastName: 'Adler', firstName: 'Anna' },
      { id: 'b', lastName: 'Berg', firstName: 'Ben' },
    ],
    assessments: [
      { id: 'k1', title: 'Klausur 1', type: 'Klausur', categoryId: 's', date: '2026-10-01', factor: 2 },
      { id: 't1', title: 'Test', type: 'Test', categoryId: 's', date: '2026-10-10', factor: 1 },
      { id: 'm1', title: 'Mündlich Okt', type: 'Mündlich', categoryId: 'm', date: '2026-10-31', factor: 1 },
    ],
    grades: {
      k1: { a: { points: 12, updatedAt: 0 }, b: { points: 4, updatedAt: 0 } },
      t1: { a: { points: 9, updatedAt: 0 } },
      m1: { a: { points: 10, updatedAt: 0 }, b: { points: null, updatedAt: 0 } },
    },
    overrides: {},
    studentNotes: {},
    gradingKey: DEFAULT_KEY,
    createdAt: 0,
    updatedAt: 0,
  }
}

describe('Notensystem', () => {
  it('rechnet Punkte und Noten um', () => {
    expect(pointsToNote(15)).toBe('1+')
    expect(pointsToNote(10)).toBe('2-')
    expect(pointsToNote(0)).toBe('6')
    expect(noteToPoints('3+')).toBe(9)
    expect(noteToPoints('6')).toBe(0)
  })
  it('liest Eingaben', () => {
    expect(parseGradeInput('12', 'punkte')).toBe(12)
    expect(parseGradeInput('16', 'punkte')).toBeUndefined()
    expect(parseGradeInput('2-', 'punkte')).toBe(10)
    expect(parseGradeInput('2', 'noten')).toBe(11)
    expect(parseGradeInput('73%', 'punkte')).toBe(10)
    expect(parseGradeInput('73,5 %'.replace(' ', ''), 'punkte')).toBe(10)
    expect(parseGradeInput('', 'punkte')).toBeNull()
    expect(parseGradeInput('abc', 'punkte')).toBeUndefined()
  })
  it('erlaubt halbe Noten und halbe Punkte', () => {
    expect(parseGradeInput('10,5', 'punkte')).toBe(10.5)
    expect(parseGradeInput('10.5', 'punkte')).toBe(10.5)
    expect(parseGradeInput('10,3', 'punkte')).toBeUndefined()
    expect(parseGradeInput('15,5', 'punkte')).toBeUndefined()
    expect(parseGradeInput('2,5', 'noten')).toBe(9.5)
    expect(parseGradeInput('2-3', 'noten')).toBe(9.5)
    expect(parseGradeInput('2/3', 'punkte')).toBe(9.5)
    expect(parseGradeInput('2-4', 'noten')).toBeUndefined()
    expect(parseGradeInput('1,5', 'noten')).toBe(12.5)
    expect(parseGradeInput('2,0', 'noten')).toBe(11)
    expect(parseGradeInput('2,3', 'noten')).toBe(10)
    expect(parseGradeInput('5,5', 'noten')).toBe(0.5)
    expect(pointsToNote(9.5)).toBe('2,5')
    expect(pointsToNote(10.5)).toBe('2-/2')
    expect(formatGrade(10.5, 'punkte')).toBe('10,5')
    expect(formatGrade(9.5, 'noten')).toBe('2,5')
  })
  it('rechnet mit halben Punkten', () => {
    const c = course()
    c.grades.m1.a.points = 9.5
    c.grades.t1.a.points = 10.5
    // Schriftlich: (12·2 + 10,5) / 3 = 11,5; Mündlich 9,5 → gesamt 10,5 → kaufmännisch 11
    expect(categoryAverage(c, 'a', 's')).toBeCloseTo(11.5)
    expect(totalAverage(c, 'a')).toBeCloseTo(10.5)
    expect(finalGrade(c, 'a').suggested).toBe(11)
    expect(assessmentStats(c, 'm1').buckets[9].count).toBe(1)
    expect(assessmentStats(c, 'm1').average).toBe(9.5)
  })
  it('nutzt den Notenschlüssel', () => {
    expect(percentToPoints(95)).toBe(15)
    expect(percentToPoints(94.9)).toBe(14)
    expect(percentToPoints(19)).toBe(0)
    expect(percentToPoints(33)).toBe(3)
  })
  it('formatiert Durchschnitte', () => {
    expect(formatAverage(11, 'noten')).toBe('2,0')
    expect(formatAverage(10.5, 'punkte')).toBe('10,50')
  })
})

describe('Berechnung', () => {
  it('gewichtet innerhalb der Kategorie nach Faktor', () => {
    expect(categoryAverage(course(), 'a', 's')).toBeCloseTo((12 * 2 + 9) / 3)
    expect(categoryAverage(course(), 'b', 'm')).toBeNull()
  })
  it('gewichtet Kategorien nach Prozent und lässt leere weg', () => {
    expect(totalAverage(course(), 'a')).toBeCloseTo((11 + 10) / 2)
    expect(totalAverage(course(), 'b')).toBe(4)
  })
  it('rundet wählbar', () => {
    expect(roundPoints(10.5, 'kaufmaennisch')).toBe(11)
    expect(roundPoints(10.49, 'kaufmaennisch')).toBe(10)
    expect(roundPoints(10.5, 'abrunden')).toBe(10)
    expect(roundPoints(10.1, 'aufrunden')).toBe(11)
    expect(roundPoints(10, 'aufrunden')).toBe(10)
  })
  it('schlägt Zeugnisnote vor und erlaubt Überschreiben', () => {
    const c = course()
    expect(finalGrade(c, 'a')).toEqual({ suggested: 11, final: 11, overridden: false })
    c.overrides.a = { points: 12, reason: 'Starke Entwicklung' }
    expect(finalGrade(c, 'a')).toMatchObject({ suggested: 11, final: 12, overridden: true })
  })
  it('erstellt den Notenspiegel', () => {
    const s = assessmentStats(course(), 'k1')
    expect(s.count).toBe(2)
    expect(s.average).toBe(8)
    expect(s.buckets[12].count).toBe(1)
    expect(s.below5).toBe(1)
  })
})

describe('Schülerimport', () => {
  it('liest Excel-Spalten mit Kopfzeile', () => {
    expect(parseStudentList('Vorname\tNachname\nZoe\tMüller\nAnna\tÄrmel')).toEqual([
      { lastName: 'Ärmel', firstName: 'Anna' },
      { lastName: 'Müller', firstName: 'Zoe' },
    ])
  })
  it('liest "Nachname, Vorname" und "Vorname Nachname"', () => {
    expect(parseStudentList('Schmidt, Lea\nMax Paul Weber\n')).toEqual([
      { lastName: 'Schmidt', firstName: 'Lea' },
      { lastName: 'Weber', firstName: 'Max Paul' },
    ])
  })
  it('liest CSV mit Semikolon ohne Kopfzeile', () => {
    expect(parseStudentList('Berg;Ben\nAdler;Anna')).toEqual([
      { lastName: 'Adler', firstName: 'Anna' },
      { lastName: 'Berg', firstName: 'Ben' },
    ])
  })
})

describe('Gewichtung festschreiben (Issue 3)', () => {
  it('ist gesperrt, sobald eine Note eingetragen ist', async () => {
    const { weightsLocked } = await import('./calc')
    const c = course()
    expect(weightsLocked(c)).toBe(true)
    expect(weightsLocked({ ...c, grades: { k1: { a: { points: null, note: 'fehlt', updatedAt: 0 } } } })).toBe(false)
    expect(weightsLocked({ ...c, grades: {} })).toBe(false)
  })
})
