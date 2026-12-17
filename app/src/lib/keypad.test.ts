import { describe, expect, it } from 'vitest'
import { formatGrade, parseGradeInput } from './grading'
import { padActive, padColumns, padValues } from './keypad'
import type { GradingSystem } from './model'

const labels = (sys: GradingSystem) => padValues(sys).map((p) => formatGrade(p, sys))
const ALL: GradingSystem[] = ['punkte', 'noten', 'viertel']

describe('Tastenfeld: alle Werte je Notenart, ohne Umschalter', () => {
  it('Punkte: 15, 14,5 … 0,5, 0 in Zeilen zu 6', () => {
    const l = labels('punkte')
    expect(l).toHaveLength(31)
    expect(l.slice(0, 6)).toEqual(['15', '14,5', '14', '13,5', '13', '12,5'])
    expect(l.at(-1)).toBe('0')
    expect(padColumns('punkte')).toBe(6)
  })

  it('Noten mit Tendenz: 1+ 1 1- 1,5 / 2+ 2 2- 2,5 … / 6', () => {
    expect(labels('noten')).toEqual([
      '1+', '1', '1-', '1,5', '2+', '2', '2-', '2,5', '3+', '3', '3-', '3,5',
      '4+', '4', '4-', '4,5', '5+', '5', '5-', '5,5', '6',
    ])
    expect(padColumns('noten')).toBe(4)
  })

  it('Viertelnoten: 1 1- 1-2 2+ … 6, kein 1+', () => {
    const v = labels('viertel')
    expect(v).toHaveLength(21)
    expect(v.slice(0, 8)).toEqual(['1', '1-', '1-2', '2+', '2', '2-', '2-3', '3+'])
    expect(v.at(-1)).toBe('6')
    expect(v).not.toContain('1+')
  })

  it('jede Taste ergibt beim Eintippen denselben Wert (Tastenfeld und Tastatur passen zusammen)', () => {
    for (const sys of ALL) for (const p of padValues(sys)) expect(parseGradeInput(formatGrade(p, sys), sys)).toBe(p)
  })

  it('keine doppelten Tasten', () => {
    for (const sys of ALL) expect(new Set(labels(sys)).size).toBe(padValues(sys).length)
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
