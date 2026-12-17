import { describe, expect, it } from 'vitest'
import { formatGrade, parseGradeInput } from './grading'
import { padActive, padColumns, padValues } from './keypad'
import type { GradingSystem } from './model'

const labels = (sys: GradingSystem) => padValues(sys).map((p) => formatGrade(p, sys))
const ALL: GradingSystem[] = ['punkte', 'noten', 'viertel']

describe('Tastenfeld: alle Werte je Notenart, ohne Umschalter', () => {
  it('Punkte: nur ganze Punkte 15 … 0, 3 je Zeile', () => {
    expect(labels('punkte')).toEqual(['15', '14', '13', '12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', '0'])
    expect(padColumns('punkte')).toBe(3)
  })

  it('Noten mit Tendenz: 1+ 1 1- / 2+ 2 2- … / 6, keine halben Noten', () => {
    expect(labels('noten')).toEqual(['1+', '1', '1-', '2+', '2', '2-', '3+', '3', '3-', '4+', '4', '4-', '5+', '5', '5-', '6'])
    expect(padColumns('noten')).toBe(3)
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
