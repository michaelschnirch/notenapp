import { useEffect, useRef } from "react";
import { newId, type Category } from "../lib/model";

/** Vorlagen für häufige Aufteilungen */
export const CATEGORY_PRESETS: { label: string; cats: [string, number][] }[] = [
  {
    label: "50 / 50",
    cats: [
      ["Schriftlich", 50],
      ["Mündlich", 50],
    ],
  },
  {
    label: "60 / 40",
    cats: [
      ["Schriftlich", 60],
      ["Mündlich", 40],
    ],
  },
  {
    label: "2/3 schriftlich",
    cats: [
      ["Schriftlich", 67],
      ["Mündlich", 33],
    ],
  },
  {
    label: "Klausur · Test · Mündlich",
    cats: [
      ["Klausuren", 50],
      ["Tests", 20],
      ["Mündlich", 30],
    ],
  },
];

interface Props {
  cats: Category[];
  onChange: (cats: Category[]) => void;
  /** Neue Zeile sofort zum Tippen bereit */
  focusNew?: boolean;
  /** Gewichtung festgeschrieben: nur Namen änderbar (Issue 3) */
  locked?: boolean;
}

/**
 * Kategorien mit Gewichtung bearbeiten (F7): beliebig viele, frei benannt, Prozent je Kategorie.
 * Ergibt die Summe nicht 100 %, wird anteilig umgerechnet (und angezeigt).
 */
export function CategoryEditor({ cats, onChange, focusNew, locked }: Props) {
  const sum = cats.reduce((a, c) => a + (Number(c.weight) || 0), 0);
  const lastRef = useRef<HTMLInputElement>(null);
  const added = useRef(false);
  useEffect(() => {
    if (added.current || focusNew) {
      lastRef.current?.focus();
      lastRef.current?.select();
      added.current = false;
    }
  }, [cats.length, focusNew]);

  const add = () => {
    added.current = true;
    onChange([
      ...cats,
      { id: newId(), name: "Neue Kategorie", weight: Math.max(0, 100 - sum) },
    ]);
  };

  return (
    <div className="cat-editor">
      {!locked && (
        <div className="presets" aria-label="Vorlagen">
          <span className="hint">Vorlage:</span>
          {CATEGORY_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="chip small-chip"
              onClick={() =>
                onChange(
                  p.cats.map(([name, weight], i) => ({
                    // vorhandene Kategorien behalten ihre Kennung, damit Leistungen zugeordnet bleiben
                    id: cats[i]?.id ?? newId(),
                    name,
                    weight,
                  })),
                )
              }
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      {cats.map((c, i) => (
        <div className="cat-row" key={c.id}>
          <input
            ref={i === cats.length - 1 ? lastRef : undefined}
            aria-label="Name der Kategorie"
            value={c.name}
            onChange={(e) =>
              onChange(
                cats.map((x, j) =>
                  j === i ? { ...x, name: e.target.value } : x,
                ),
              )
            }
          />
          <input
            aria-label={`Gewicht von ${c.name} in Prozent`}
            type="number"
            min={0}
            max={100}
            inputMode="numeric"
            disabled={locked}
            value={c.weight}
            onChange={(e) =>
              onChange(
                cats.map((x, j) =>
                  j === i
                    ? { ...x, weight: Math.max(0, Number(e.target.value) || 0) }
                    : x,
                ),
              )
            }
          />
          <span className="pct">
            %
            {sum > 0 && sum !== 100 && (
              <small> ≙ {Math.round((c.weight / sum) * 100)} %</small>
            )}
          </span>
          {cats.length > 1 && !locked ? (
            <button
              type="button"
              className="icon"
              aria-label={`${c.name} entfernen`}
              onClick={() => onChange(cats.filter((_, j) => j !== i))}
            >
              ✕
            </button>
          ) : (
            <span />
          )}
        </div>
      ))}
      <div className="cat-foot">
        {!locked && (
          <button type="button" className="secondary small" onClick={add}>
            + Kategorie
          </button>
        )}
        <span className={sum === 100 ? "ok" : "warn"}>
          Summe: {sum} %
          {sum !== 100 && sum > 0 && " (wird anteilig umgerechnet)"}
          {sum === 0 && " – bitte Gewichte eintragen"}
        </span>
      </div>
    </div>
  );
}

/** Hinweis, dass die Gewichtung festgeschrieben ist, mit bewusstem Entsperren (Issue 3). */
export function WeightLockNotice({
  unlocked,
  onUnlock,
}: {
  unlocked: boolean;
  onUnlock: () => void;
}) {
  if (unlocked)
    return (
      <p className="warn-msg">
        Achtung: Du änderst die Gewichtung, obwohl schon Noten eingetragen sind.
        Alle Durchschnitte werden neu berechnet.
      </p>
    );
  return (
    <p className="hint lock-note">
      🔒 Die Gewichtung ist festgeschrieben, weil schon Noten eingetragen sind.
      Sie gilt für den ganzen Kurs und soll sich im Schuljahr nicht ändern.
      Namen kannst du weiter anpassen.{" "}
      <button type="button" className="link" onClick={onUnlock}>
        Trotzdem ändern …
      </button>
    </p>
  );
}
