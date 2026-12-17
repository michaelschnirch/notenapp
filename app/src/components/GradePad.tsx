import type { ReactNode } from 'react'
import { formatGrade, gradeLevel } from '../lib/grading'
import { padColumns, padValues } from '../lib/keypad'
import type { GradingSystem } from '../lib/model'

interface Props {
  system: GradingSystem
  onPick: (points: number) => void
  /** aktuell eingetragener Wert, wird hervorgehoben */
  current?: number | null
  compact?: boolean
  /** weitere Knöpfe über den Tasten (z. B. Löschen, Weiter) */
  extra?: ReactNode
}

/**
 * Tastenfeld für Noten: alle Werte der Notenart des Kurses auf einen Blick, ohne Umschalter
 * (Punkte inkl. halber Punkte, Noten mit Tendenz inkl. halber Noten, Viertelnoten).
 */
export function GradePad({ system, onPick, current, compact, extra }: Props) {
  return (
    <div className={compact ? 'grade-pad compact' : 'grade-pad'}>
      {extra && <div className="pad-mode">{<span className="pad-extra">{extra}</span>}</div>}
      <div
        className="pad"
        style={{ gridTemplateColumns: `repeat(${padColumns(system)}, minmax(0, 1fr))` }}
        aria-label={system === 'punkte' ? 'Punkte wählen' : 'Note wählen'}
      >
        {padValues(system).map((p) => (
          <button
            type="button"
            key={p}
            className={`pad-btn lvl-${gradeLevel(p)} ${current === p ? 'current' : ''}`}
            aria-pressed={current === p}
            onClick={() => onPick(p)}
          >
            {formatGrade(p, system)}
          </button>
        ))}
      </div>
    </div>
  )
}
