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
 * Alle Werte (als Punkte) für das Tastenfeld, beste Note zuerst, ohne Umschalter ganz/halb.
 * Punkte: 15, 14,5, 14 … 0 (31 Tasten).
 * Noten mit Tendenz: 1+, 1, 1-, 1,5, 2+ … 5,5, 6 (21 Tasten).
 * Viertelnoten: 1, 1-, 1-2, 2+ … 6 (21 Tasten); ein 1+ gibt es dort nicht.
 */
export function padValues(system: GradingSystem): number[] {
  if (system === 'viertel') return Array.from({ length: 21 }, (_, k) => (20 - k) * 0.75)
  if (system === 'noten') return [...Array.from({ length: 16 }, (_, i) => 15 - i), ...HALF_NOTES.map((h) => h.points)].sort((a, b) => b - a)
  return Array.from({ length: 31 }, (_, i) => 15 - i / 2)
}

/** Spalten des Tastenfelds: eine Zeile je ganzer Note (Punkte: 6 Tasten von 15 bis 12,5 usw.). */
export const padColumns = (system: GradingSystem): number => (system === 'punkte' ? 6 : 4)
