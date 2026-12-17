import { describe, expect, it } from 'vitest'
import { formatGrade, parseGradeInput } from './grading'
import { hasHalfToggle, needsHalf, padActive, padValues } from './keypad'
import type { GradingSystem } from './model'

const labels = (sys: GradingSystem, half: boolean) => padValues(sys, half).map((p) => formatGrade(p, sys))

describe('Tastenfeld: Werte je Notenart', () => {
  it('Punkte: 15 … 0 und halbe Punkte 14,5 … 0,5', () => {
    expect(labels('punkte', false)).toEqual(['15', '14', '13', '12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0'])
    expect(labels('punkte', true)[0]).toBe('14,5')
    expect(labels('punkte', true)).toHaveLength(15)
    expect(labels('punkte', true).at(-1)).toBe('0,5')
  })

  it('Noten mit Tendenz: 1+ … 6 und halbe Noten 1,5 … 5,5', () => {
    expect(labels('noten', false)).toEqual(['1+', '1', '1-', '2+', '2', '2-', '3+', '3', '3-', '4+', '4', '4-', '5+', '5', '5-', '6'])
    expect(labels('noten', true)).toEqual(['1,5', '2,5', '3,5', '4,5', '5,5'])
  })

  it('Viertelnoten: immer alle 21 Stufen ohne Umschalter, kein 1+', () => {
    expect(hasHalfToggle('viertel')).toBe(false)
    for (const half of [false, true]) {
      const v = labels('viertel', half)
      expect(v).toHaveLength(21)
      expect(v.slice(0, 6)).toEqual(['1', '1-', '1-2', '2+', '2', '2-'])
      expect(v.at(-1)).toBe('6')
      expect(v).not.toContain('1+')
    }
    expect(needsHalf(11.25, 'viertel')).toBe(false)
  })

  it('jede Taste ergibt beim Eintippen denselben Wert (Tastenfeld und Tastatur passen zusammen)', () => {
    for (const sys of ['punkte', 'noten', 'viertel'] as GradingSystem[])
      for (const half of [false, true])
        for (const p of padValues(sys, half)) expect(parseGradeInput(formatGrade(p, sys), sys)).toBe(p)
  })

  it('jeder gültige Wert ist über eine Taste erreichbar', () => {
    const all = (sys: GradingSystem) => new Set([...padValues(sys, false), ...padValues(sys, true)])
    for (let p = 0; p <= 15; p += 0.5) expect(all('punkte').has(p)).toBe(true)
    for (let k = 0; k <= 20; k++) expect(all('viertel').has(k * 0.75)).toBe(true)
  })

  it('feinere Tasten nur, wenn der Wert sie braucht', () => {
    expect(needsHalf(10.5, 'punkte')).toBe(true)
    expect(needsHalf(10, 'punkte')).toBe(false)
    expect(needsHalf(9.5, 'noten')).toBe(true)
    expect(needsHalf(null, 'punkte')).toBe(false)
  })
})

describe('Tastenfeld: Einstellung', () => {
  it('automatisch: Touch-Gerät ja, Computer nein', () => {
    expect(padActive('auto', true)).toBe(true)
    expect(padActive('auto', false)).toBe(false)
    expect(padActive(undefined, true)).toBe(true)
  })
  it('immer Tastenfeld bzw. immer Tastatur', () => {
    expect(padActive('pad', false)).toBe(true)
    expect(padActive('keyboard', true)).toBe(false)
  })
})
