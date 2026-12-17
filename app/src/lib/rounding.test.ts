// Prüfung aller Rechen- und Rundungsstellen mit von Hand nachgerechneten Grenzfällen
// und einem Abgleich gegen exakte Bruchrechnung (ohne Gleitkomma).
import { describe, expect, it } from 'vitest'
import { finalGrade, totalAverage, categoryAverage, roundPoints } from './calc'
import { averageValue, DEFAULT_KEY, decimalNoteToPoints, formatAverage, parseGradeInput, pointsFromTasks, pointsToNote } from './grading'
import type { Assessment, Category, Course, Rounding } from './model'

function kurs(cats: Category[], as: Assessment[], pts: Record<string, number>, rounding: Rounding = 'kaufmaennisch'): Course {
  const grades: Course['grades'] = {}
  for (const [id, p] of Object.entries(pts)) grades[id] = { s: { points: p, updatedAt: 0 } }
  return {
    id: 'k', name: 'K', subject: '', schoolYear: '2026/27', term: 1, system: 'punkte', rounding,
    categories: cats, students: [{ id: 's', lastName: 'A', firstName: 'B' }], assessments: as, grades,
    overrides: {}, studentNotes: {}, gradingKey: DEFAULT_KEY, createdAt: 0, updatedAt: 0,
  }
}
const L = (id: string, categoryId: string, factor = 1): Assessment => ({ id, title: id, type: 'Klausur', categoryId, date: '', factor })

describe('Grenzfälle, von Hand nachgerechnet', () => {
  it('x,5 genau auf der Grenze: 9 und 10 → 9,5 → kaufmännisch 10, abgerundet 9, aufgerundet 10', () => {
    const cats = [{ id: 'a', name: 'A', weight: 100 }]
    const as = [L('1', 'a'), L('2', 'a')]
    expect(finalGrade(kurs(cats, as, { 1: 9, 2: 10 }), 's').suggested).toBe(10)
    expect(finalGrade(kurs(cats, as, { 1: 9, 2: 10 }, 'abrunden'), 's').suggested).toBe(9)
    expect(finalGrade(kurs(cats, as, { 1: 9, 2: 10 }, 'aufrunden'), 's').suggested).toBe(10)
  })

  it('Gleitkomma-Falle: 60 %/40 % mit 9,1 und 10,1 → genau 9,5, nicht 9,4999…', () => {
    // 0,6·(28/3) + 0,4·(39/4) = 5,6 + 3,9 = 9,5
    const cats = [{ id: 'a', name: 'A', weight: 60 }, { id: 'b', name: 'B', weight: 40 }]
    const as = [L('1', 'a'), L('2', 'a'), L('3', 'a'), L('4', 'b'), L('5', 'b'), L('6', 'b'), L('7', 'b')]
    const c = kurs(cats, as, { 1: 9, 2: 9, 3: 10, 4: 10, 5: 10, 6: 9.5, 7: 9.5 })
    expect(categoryAverage(c, 's', 'a')).toBeCloseTo(28 / 3, 12)
    expect(categoryAverage(c, 's', 'b')).toBeCloseTo(9.75, 12)
    expect(finalGrade(c, 's').suggested).toBe(10)
    expect(formatAverage(totalAverage(c, 's'), 'punkte', 'kaufmaennisch')).toBe('9,50')
  })

  it('Faktor 0,5 und halbe Punkte: (12·2 + 7,5·0,5) / 2,5 = 11,1', () => {
    const cats = [{ id: 'a', name: 'A', weight: 100 }]
    const c = kurs(cats, [L('1', 'a', 2), L('2', 'a', 0.5)], { 1: 12, 2: 7.5 })
    expect(totalAverage(c, 's')).toBeCloseTo(11.1, 12)
    expect(finalGrade(c, 's').suggested).toBe(11)
  })

  it('Kategorie ohne Noten zählt nicht, die anderen werden hochgerechnet', () => {
    const cats = [{ id: 'a', name: 'A', weight: 30 }, { id: 'b', name: 'B', weight: 70 }]
    const c = kurs(cats, [L('1', 'a'), L('2', 'b')], { 1: 8 })
    expect(totalAverage(c, 's')).toBe(8)
  })

  it('kein Runden vor dem Gewichten: 50 %/50 % mit 10,5 und 9,5 → 10, nicht 11 + 10 → 10,5 → 11', () => {
    const cats = [{ id: 'a', name: 'A', weight: 50 }, { id: 'b', name: 'B', weight: 50 }]
    const c = kurs(cats, [L('1', 'a'), L('2', 'a'), L('3', 'b'), L('4', 'b')], { 1: 10, 2: 11, 3: 9, 4: 10 })
    expect(totalAverage(c, 's')).toBe(10)
    expect(finalGrade(c, 's').suggested).toBe(10)
  })
})

describe('Anzeige widerspricht nie der Zeugnisnote', () => {
  it('9,4975 erscheint als 9,49 (Zeugnis 9), nicht als 9,50', () => {
    expect(formatAverage(9.4975, 'punkte', 'kaufmaennisch')).toBe('9,49')
    expect(roundPoints(9.4975, 'kaufmaennisch')).toBe(9)
    expect(formatAverage(10.996, 'punkte', 'abrunden')).toBe('10,99')
    expect(formatAverage(10.002, 'punkte', 'aufrunden')).toBe('10,01')
    expect(formatAverage(9.5, 'punkte', 'kaufmaennisch')).toBe('9,50')
  })
  it('Notensystem: 9,4975 P. → Note 2,51 (nicht 2,50), 9,5 P. → 2,5', () => {
    expect(formatAverage(9.4975, 'noten', 'kaufmaennisch')).toBe('2,51')
    expect(formatAverage(9.5, 'noten', 'kaufmaennisch')).toBe('2,5')
    expect(formatAverage(11, 'noten', 'kaufmaennisch')).toBe('2,0')
  })
  it('0 Punkte beim Aufrunden ergibt 0, nicht „-0“', () => {
    expect(Object.is(roundPoints(0, 'aufrunden'), 0)).toBe(true)
    expect(formatAverage(0, 'punkte', 'aufrunden')).toBe('0,00')
  })
  it('Klassenschnitt ohne Zeugnisbezug wird normal gerundet, auch bei 1,005-Fallen', () => {
    expect(averageValue(10.125, 'punkte')).toBe(10.13)
    expect(averageValue(1.005, 'punkte')).toBe(1.01)
  })
})

describe('Umrechnung Note ↔ Punkte (17 − 3·Note)', () => {
  it('ganze Noten mit Tendenz; halbe Noten werden nicht angenommen', () => {
    const tab: [string, number][] = [['1', 14], ['2', 11], ['3', 8], ['4', 5], ['5', 2], ['6', 0], ['1+', 15], ['2-', 10], ['5-', 1]]
    for (const [n, p] of tab) expect(parseGradeInput(n, 'noten'), n).toBe(p)
    for (const n of ['1,5', '2,5', '2-3']) expect(parseGradeInput(n, 'noten'), n).toBeUndefined()
    expect(pointsToNote(9.5)).toBe('2,5')
    expect(pointsToNote(10)).toBe('2-')
    expect(decimalNoteToPoints(2.3)).toBe(10) // 10,1 → 10
  })
})

describe('Klausur: Aufgabenpunkte → Note (Notenschlüssel, „ab x %“)', () => {
  const a = { tasks: [{ id: 't', max: 60 }] } as Assessment
  it('genau auf der Grenze zählt die höhere Note, knapp darunter nicht', () => {
    expect(pointsFromTasks(a, { t: 27 }, DEFAULT_KEY)).toBe(5) // 45 %
    expect(pointsFromTasks(a, { t: 26.75 }, DEFAULT_KEY)).toBe(4) // 44,58 %
    expect(pointsFromTasks(a, { t: 57 }, DEFAULT_KEY)).toBe(15) // 95 %
    expect(pointsFromTasks({ tasks: [{ id: 't', max: 100 }] } as Assessment, { t: 29 }, DEFAULT_KEY)).toBe(2) // 0,29·100 = 28,999… in Gleitkomma
  })
  it('alle Viertelpunkte bis 120 Höchstpunkte stimmen mit exakter Rechnung überein', () => {
    for (let max = 1; max <= 120; max++)
      for (let q = 0; q <= max * 4; q++) {
        let want = 0
        for (let p = 15; p >= 0; p--) if (q * 100 >= DEFAULT_KEY[p] * max * 4) { want = p; break }
        const got = pointsFromTasks({ tasks: [{ id: 't', max }] } as Assessment, { t: q / 4 }, DEFAULT_KEY)
        if (got !== want) throw new Error(`${q / 4}/${max}: ${got} statt ${want}`)
      }
  })
})

describe('Abgleich mit exakter Bruchrechnung (zufällige Kurse)', () => {
  type Fr = [bigint, bigint]
  const fr = (x: number): Fr => [BigInt(Math.round(x * 100)), 100n]
  const add = (a: Fr, b: Fr): Fr => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]]
  const mul = (a: Fr, b: Fr): Fr => [a[0] * b[0], a[1] * b[1]]
  const div = (a: Fr, b: Fr): Fr => [a[0] * b[1], a[1] * b[0]]
  const floor = (n: bigint, d: bigint) => n / d // n, d ≥ 0
  const exactRound = ([n, d]: Fr, mode: Rounding) =>
    Number(mode === 'abrunden' ? floor(n, d) : mode === 'aufrunden' ? floor(n + d - 1n, d) : floor(2n * n + d, 2n * d))

  it('Zeugnisvorschlag und Anzeige stimmen in 20 000 Kursen', () => {
    let seed = 7
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)]
    for (let i = 0; i < 20000; i++) {
      const cats = Array.from({ length: 1 + Math.floor(rnd() * 3) }, (_, k) => ({ id: 'c' + k, name: 'c', weight: pick([1, 3, 10, 20, 25, 30, 33, 34, 40, 50, 60, 70]) }))
      const as = Array.from({ length: 1 + Math.floor(rnd() * 7) }, (_, k) => L('a' + k, pick(cats).id, pick([0.25, 0.5, 1, 1, 1.5, 2, 3])))
      const pts: Record<string, number> = {}
      for (const a of as) pts[a.id] = Math.floor(rnd() * 31) / 2
      const mode = pick<Rounding>(['kaufmaennisch', 'abrunden', 'aufrunden'])
      const c = kurs(cats, as, pts, mode)
      let S: Fr = [0n, 1n], W: Fr = [0n, 1n]
      for (const k of cats) {
        let s: Fr = [0n, 1n], w: Fr = [0n, 1n]
        for (const a of as) if (a.categoryId === k.id) { s = add(s, mul(fr(pts[a.id]), fr(a.factor))); w = add(w, fr(a.factor)) }
        if (w[0] === 0n) continue
        S = add(S, mul(div(s, w), fr(k.weight))); W = add(W, fr(k.weight))
      }
      const want = exactRound(div(S, W), mode)
      expect(finalGrade(c, 's').suggested).toBe(want)
      // Wer die angezeigte Zahl selbst rundet, kommt auf dieselbe Zeugnisnote
      const shown = Number(formatAverage(totalAverage(c, 's'), 'punkte', mode).replace(',', '.'))
      expect(exactRound(fr(shown), mode)).toBe(want)
    }
  }, 30000)
})
