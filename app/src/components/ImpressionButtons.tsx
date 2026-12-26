import { IMPRESSION_VALUES, impressionClass, impressionName, impressionSymbol } from '../lib/impressions'
import type { ImpressionValue } from '../lib/model'

/** Fünf Tasten von −− bis ++ für den mündlichen Eindruck (F24). */
export function ImpressionButtons({ label, onPick, large }: { label: string; onPick: (v: ImpressionValue) => void; large?: boolean }) {
  return (
    <div className={large ? 'imp-pad large' : 'imp-pad'} role="group" aria-label={label}>
      {IMPRESSION_VALUES.map((v) => (
        <button
          type="button"
          key={v}
          className={`imp-btn ${impressionClass(v)}`}
          title={impressionName(v)}
          aria-label={`${label}: ${impressionName(v)}`}
          onClick={() => onPick(v)}
        >
          {impressionSymbol(v)}
        </button>
      ))}
    </div>
  )
}
