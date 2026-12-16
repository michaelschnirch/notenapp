import { useState, type ReactNode } from "react";
import { formatGrade, gradeLevel } from "../lib/grading";
import { halfLabel, hasHalfToggle, needsHalf, padValues } from "../lib/keypad";
import type { GradingSystem } from "../lib/model";

interface Props {
  system: GradingSystem;
  onPick: (points: number) => void;
  /** aktuell eingetragener Wert, wird hervorgehoben */
  current?: number | null;
  /** Umschalter ganz/halb von außen steuern (bleibt dann z. B. über mehrere Schüler erhalten) */
  half?: boolean;
  onHalfChange?: (half: boolean) => void;
  compact?: boolean;
  /** weitere Knöpfe rechts neben dem Umschalter (z. B. Löschen, Weiter) */
  extra?: ReactNode;
}

/** Tastenfeld für Noten in allen Notenarten (Punkte, Noten mit Tendenz, Viertelnoten). */
export function GradePad({
  system,
  onPick,
  current,
  half: halfProp,
  onHalfChange,
  compact,
  extra,
}: Props) {
  const [halfState, setHalfState] = useState(() => needsHalf(current, system));
  const half = halfProp ?? halfState;
  const setHalf = (h: boolean) => {
    setHalfState(h);
    onHalfChange?.(h);
  };
  return (
    <div className={compact ? "grade-pad compact" : "grade-pad"}>
      <div
        className="pad-mode"
        role="group"
        aria-label="Ganze oder feinere Werte"
      >
        {hasHalfToggle(system) && (
          <>
            <button
              type="button"
              className={half ? "chip" : "chip on"}
              aria-pressed={!half}
              onClick={() => setHalf(false)}
            >
              Ganze
            </button>
            <button
              type="button"
              className={half ? "chip on" : "chip"}
              aria-pressed={half}
              onClick={() => setHalf(true)}
            >
              {halfLabel(system)}
            </button>
          </>
        )}
        {extra && <span className="pad-extra">{extra}</span>}
      </div>
      <div
        className={system === "viertel" ? "pad viertel" : "pad"}
        aria-label={system === "punkte" ? "Punkte wählen" : "Note wählen"}
      >
        {padValues(system, half).map((p) => (
          <button
            type="button"
            key={p}
            className={`pad-btn lvl-${gradeLevel(p)} ${current === p ? "current" : ""}`}
            aria-pressed={current === p}
            onClick={() => onPick(p)}
          >
            {formatGrade(p, system)}
          </button>
        ))}
      </div>
    </div>
  );
}
