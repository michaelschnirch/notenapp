import { HALF_NOTES } from './grading'
import type { GradingSystem, Settings } from './model'

/** Wie Noten in der Tabelle eingegeben werden (Issue 17). */
export type GradeInputMode = NonNullable<Settings['gradeInput']>

export const GRADE_INPUT_LABELS: Record<GradeInputMode, string> = {
  auto: 'Automatisch (Handy und Tablet: Tastenfeld, Computer: Tastatur)',
  pad: 'Immer Tastenfeld',
  keyboard: 'Immer Tastatur',
}

/** Touch-Gerät (Handy, Tablet): der Hauptzeiger ist ein Finger. */
export function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
}

/** Soll die Notentabelle das Tastenfeld statt der Tastatur verwenden? */
export function padActive(mode: GradeInputMode | undefined, touch: boolean = isTouchDevice()): boolean {
  if (mode === 'pad') return true
  if (mode === 'keyboard') return false
  return touch
}

/**
 * Werte (als Punkte) für das Tastenfeld, beste Note zuerst.
 * Punkte: 15 … 0 bzw. halbe Punkte 14,5 … 0,5.
 * Noten mit Tendenz: 1+ … 6 bzw. halbe Noten 1,5 … 5,5.
 * Viertelnoten: immer alle Viertel 1, 1-, 1-2, 2+ … 6 (kein Umschalter).
 */
export function padValues(system: GradingSystem, half: boolean): number[] {
  // Viertelnoten: immer alle 21 Stufen (1, 1-, 1-2, 2+ … 6), ohne Umschalter; ein 1+ gibt es dort nicht.
  if (system === 'viertel') return Array.from({ length: 21 }, (_, k) => (20 - k) * 0.75)
  if (!half) return Array.from({ length: 16 }, (_, i) => 15 - i)
  if (system === 'noten') return HALF_NOTES.map((h) => h.points)
  return Array.from({ length: 15 }, (_, i) => 14.5 - i)
}

/** Beschriftung des Umschalters für die feineren Werte. */
export function halfLabel(system: GradingSystem): string {
  return system === 'viertel' ? 'Viertel' : system === 'noten' ? 'Halbe Noten' : 'Halbe Punkte'
}

/** Liegt ein gespeicherter Wert nur auf der feineren Ebene (z. B. 10,5 P. oder „2-“ bei Viertelnoten)? */
export function needsHalf(points: number | null | undefined, system: GradingSystem): boolean {
  if (points == null || !hasHalfToggle(system)) return false
  return !padValues(system, false).includes(points) && padValues(system, true).includes(points)
}

/** Umschalter ganz/halb nur bei Punkten und Noten mit Tendenz, nicht bei Viertelnoten. */
export const hasHalfToggle = (system: GradingSystem): boolean => system !== 'viertel'
