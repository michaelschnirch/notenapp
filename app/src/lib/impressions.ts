// Mündlicher Eindruck (F24): schnelle Beobachtung von −− bis ++.
// Steht getrennt von den Noten und geht in keinen Durchschnitt ein, er ist nur ein Hinweis für die mündliche Note.
import type { Course, Impression, ImpressionValue } from './model'

export const IMPRESSION_VALUES: ImpressionValue[] = [-2, -1, 0, 1, 2]

const SYMBOLS = ['−−', '−', '0', '+', '++']
const NAMES = ['sehr schwach', 'schwach', 'neutral', 'gut', 'sehr gut']

export const impressionSymbol = (v: ImpressionValue) => SYMBOLS[v + 2]
export const impressionName = (v: ImpressionValue) => NAMES[v + 2]
/** Farbklasse wie bei den Noten; neutral bleibt ohne Farbe. */
export const impressionClass = (v: ImpressionValue) => (v > 0 ? 'lvl-gut' : v < 0 ? 'lvl-schwach' : '')

export interface ImpressionSummary {
  /** Mittel aller Eindrücke, gerundet auf eine Stufe */
  value: ImpressionValue
  count: number
  /** z. B. „++ 1× · + 3× · − 1×“ */
  detail: string
}

/** Zusammenfassung aller Eindrücke eines Schülers. null = noch keine. */
export function impressionSummary(list: Impression[] | undefined): ImpressionSummary | null {
  if (!list?.length) return null
  const mean = list.reduce((m, i) => m + i.value, 0) / list.length
  // Halbe nach beiden Seiten gleich runden, damit + und − symmetrisch sind (Math.round(-0.5) wäre 0)
  const value = (mean < 0 ? -Math.round(-mean) : Math.round(mean)) as ImpressionValue
  const detail = [...IMPRESSION_VALUES]
    .reverse()
    .map((v) => ({ v, n: list.filter((i) => i.value === v).length }))
    .filter((x) => x.n)
    .map((x) => `${impressionSymbol(x.v)} ${x.n}×`)
    .join(' · ')
  return { value, count: list.length, detail }
}

export const hasImpressions = (c: Course) => c.students.some((s) => c.impressions?.[s.id]?.length)
