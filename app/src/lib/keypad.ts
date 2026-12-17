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
 * Werte (als Punkte) für das Tastenfeld, beste Note zuerst, ohne Umschalter.
 * Punkte: nur ganze Punkte 15 … 0 (halbe Punkte entstehen nur rechnerisch).
 * Noten mit Tendenz: 1+, 1, 1- … 6 (halbe Noten gibt es dort nicht).
 * Viertelnoten: 1, 1-, 1-2, 2+ … 6 (21 Tasten); ein 1+ gibt es dort nicht.
 */
export function padValues(system: GradingSystem): number[] {
  if (system === 'viertel') return Array.from({ length: 21 }, (_, k) => (20 - k) * 0.75)
  return Array.from({ length: 16 }, (_, i) => 15 - i)
}

/** Spalten des Tastenfelds: eine Zeile je ganzer Note (15 14 13 = 1+ 1 1-; Viertel: 1 1- 1-2 2+). */
export const padColumns = (system: GradingSystem): number => (system === 'viertel' ? 4 : 3)
