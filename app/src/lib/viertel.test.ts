// Viertelnoten-Kurse: Punkte = 18 − 3·Note, Zeugnis ganze Note, ab x,5 die schlechtere.
// Alle Erwartungswerte von Hand nachgerechnet.
import { describe, expect, it } from 'vitest'
import { assessmentStats, finalGrade, totalAverage } from './calc'
import { convertPoints, formatAverage, formatGrade, parseGradeInput, pointsFromTasks, VIERTEL_KEY } from './grading'
import type { Assessment, Course } from './model'

function kurs(pts: Record<string, number>, weights = [100], cats?: Record<string, string>): Course {
  const categories = weights.map((w, i) => ({ id: 'c' + i, name: 'K' + i, weight: w }))
  const ids = Object.keys(pts)
  return {
    id: 'k', name: 'K', subject: '', schoolYear: '2026/27', term: 1, system: 'viertel', rounding: 'kaufmaennisch',
    categories, students: [{ id: 's', lastName: 'A', firstName: 'B' }],
    assessments: ids.map((id) => ({ id, title: id, type: 'Test', categoryId: cats?.[id] ?? 'c0', date: '', factor: 1 })),
    grades: Object.fromEntries(ids.map((id) => [id, { s: { points: pts[id], updatedAt: 0 } }])),
    overrides: {}, studentNotes: {}, gradingKey: [...VIERTEL_KEY], createdAt: 0, updatedAt: 0,
  }
}
const P = (note: string) => parseGradeInput(note, 'viertel', VIERTEL_KEY) as number

describe('Viertelnoten: Eingabe und Anzeige', () => {
  it('Zeichen bedeuten Viertel: 2- = 2,25, 2-3 = 2,5, 3+ = 2,75', () => {
    const tab: [string, number][] = [['1', 15], ['1-', 14.25], ['1-2', 13.5], ['2+', 12.75], ['2', 12], ['2-', 11.25], ['2-3', 10.5], ['2/3', 10.5], ['3+', 9.75], ['6+', 0.75], ['6', 0], ['2,25', 11.25], ['2,5', 10.5], ['2,75', 9.75]]
    for (const [n, p] of tab) expect(parseGradeInput(n, 'viertel', VIERTEL_KEY), n).toBe(p)
    expect(parseGradeInput('1+', 'viertel')).toBeUndefined()
    expect(parseGradeInput('7', 'viertel')).toBeUndefined()
    expect(parseGradeInput('2,3', 'viertel')).toBeUndefined() // keine Viertelnote
    expect(parseGradeInput('73%', 'viertel', VIERTEL_KEY)).toBe(9) // 3 ab 71 %
    expect(formatGrade(10.5, 'viertel')).toBe('2-3')
    expect(formatGrade(11.25, 'viertel')).toBe('2-')
  })
})

describe('Viertelnoten: Zeugnisnote', () => {
  it('2 und 3 → Schnitt 2,5 → 3 (ab ,5 die schlechtere)', () => {
    const c = kurs({ a: P('2'), b: P('3') })
    expect(formatAverage(totalAverage(c, 's'), 'viertel', c.rounding)).toBe('2,5')
    expect(formatGrade(finalGrade(c, 's').suggested, 'viertel')).toBe('3')
  })
  it('2- und 2-3 → 2,375 → 2', () => {
    const c = kurs({ a: P('2-'), b: P('2-3') })
    expect(formatGrade(finalGrade(c, 's').suggested, 'viertel')).toBe('2')
  })
  it('2-, 2-3, 3+ → genau 2,5 → 3; 60/40 mit 2,4167 und 2,625 → genau 2,5 → 3', () => {
    expect(finalGrade(kurs({ a: P('2-'), b: P('2-3'), c: P('3+') }), 's').suggested).toBe(9)
    // K0: 2-, 2-, 2+ → (2,25 + 2,25 + 1,75) / 3 = 2,0833…; K1: 3, 3- → 3,125
    // 60 % · 2,0833… + 40 % · 3,125 = 1,25 + 1,25 = 2,5 → 3
    const c = kurs({ a: P('2-'), b: P('2-'), c: P('2+'), d: P('3'), e: P('3-') }, [60, 40], { d: 'c1', e: 'c1' })
    expect(formatAverage(totalAverage(c, 's'), 'viertel', c.rounding)).toBe('2,5')
    expect(finalGrade(c, 's').suggested).toBe(9)
  })
  it('Schnitt 2,49 wird als 2,49 angezeigt (Zeugnis 2), nie als 2,50', () => {
    const avg = 18 - 3 * 2.4999
    expect(formatAverage(avg, 'viertel', 'kaufmaennisch')).toBe('2,49')
    expect(finalGrade(kurs({ a: avg }), 's').suggested).toBe(12)
  })
  it('Grenzen bei 1 und 6', () => {
    expect(finalGrade(kurs({ a: P('1'), b: P('1-') }), 's').suggested).toBe(15)
    expect(finalGrade(kurs({ a: P('6'), b: P('5-6') }), 's').suggested).toBe(0)
  })
})

describe('Viertelnoten: Notenspiegel und Aufgabenpunkte', () => {
  it('zählt nach ganzen Noten, 2-3 zur 3, 4-5 als „Note 5 oder 6“', () => {
    const c = kurs({ a: P('2-3'), b: P('4-5'), c: P('2') })
    c.students.push({ id: 't', lastName: 'B', firstName: 'C' }, { id: 'u', lastName: 'C', firstName: 'D' })
    c.grades.a = { s: { points: P('2-3'), updatedAt: 0 }, t: { points: P('4-5'), updatedAt: 0 }, u: { points: P('2'), updatedAt: 0 } }
    const st = assessmentStats(c, 'a')
    expect(st.buckets.map((b) => `${b.label}:${b.count}`).join(' ')).toBe('6:0 5:1 4:0 3:1 2:1 1:0')
    expect(st.below5).toBe(1)
  })
  it('45 % → 4-5, 44,5 % → 5+', () => {
    const a = { tasks: [{ id: 't', max: 60 }] } as Assessment
    expect(formatGrade(pointsFromTasks(a, { t: 27 }, VIERTEL_KEY), 'viertel')).toBe('4-5')
    expect(formatGrade(pointsFromTasks(a, { t: 26.75 }, VIERTEL_KEY), 'viertel')).toBe('5+')
    expect(formatGrade(pointsFromTasks(a, { t: 57.75 }, VIERTEL_KEY), 'viertel')).toBe('1') // 96,25 %
  })
})

describe('Wechsel des Notensystems', () => {
  it('Note bleibt gleich', () => {
    expect(convertPoints(9.5, 'noten', 'viertel')).toBe(10.5) // 2,5 → 2-3
    expect(convertPoints(11, 'punkte', 'viertel')).toBe(12) // 2 → 2
    expect(convertPoints(0, 'noten', 'viertel')).toBe(0) // 6 → 6
    expect(convertPoints(10.5, 'viertel', 'noten')).toBe(9.5) // 2-3 → 2,5
    expect(convertPoints(0, 'viertel', 'punkte')).toBe(0)
    expect(convertPoints(15, 'viertel', 'noten')).toBe(14) // 1 → 1
  })
})

describe('Abgleich mit exakter Bruchrechnung', () => {
  it('Zeugnisnote und Anzeige in 20 000 zufälligen Viertelnoten-Kursen', () => {
    let seed = 11
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 20000; i++) {
      const w = [Math.ceil(rnd() * 70), Math.ceil(rnd() * 70)]
      const pts: Record<string, number> = {}
      const cats: Record<string, string> = {}
      const n = 1 + Math.floor(rnd() * 6)
      for (let j = 0; j < n; j++) {
        pts['a' + j] = Math.floor(rnd() * 21) * 0.75
        cats['a' + j] = rnd() < 0.5 ? 'c0' : 'c1'
      }
      const c = kurs(pts, w, cats)
      // exakt in Vierteln der Note: q = 4·Note = 24 − 4·P/3 = 24 − k (k = P/0,75)
      // exakt in Vierteln der Note: 4·Note = 24 − k (k = P / 0,75), Summe über Kategorien als Bruch
      let N = 0n, D = 1n, W = 0n
      for (const [ci, wt] of w.entries()) {
        const ks = Object.keys(pts).filter((id) => cats[id] === 'c' + ci).map((id) => BigInt(24 - Math.round(pts[id] / 0.75)))
        if (!ks.length) continue
        const sum = ks.reduce((a, b) => a + b, 0n)
        N = N * BigInt(ks.length) + sum * BigInt(wt) * D
        D = D * BigInt(ks.length)
        W += BigInt(wt)
      }
      // Note·4 = N / (D·W); ganze Note = floor(Note + 1/2) = floor((N + 2·D·W) / (4·D·W))
      const whole = Number((N + 2n * D * W) / (4n * D * W))
      expect(finalGrade(c, 's').suggested).toBe(18 - 3 * whole)
      const shown = Number(formatAverage(totalAverage(c, 's'), 'viertel', c.rounding).replace(',', '.'))
      expect(Math.floor(shown + 0.5 + 1e-9)).toBe(whole)
    }
  }, 30000)
})
