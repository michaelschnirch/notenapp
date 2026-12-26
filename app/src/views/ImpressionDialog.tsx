import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { ImpressionButtons } from '../components/ImpressionButtons'
import { impressionClass, impressionName, impressionSymbol } from '../lib/impressions'
import type { Course } from '../lib/model'
import { todayIso, useStore } from '../lib/store'

/** Mündlichen Eindruck für den ganzen Kurs festhalten (F24): eine Zeile je Schüler, ein Klick je Eindruck. */
export function ImpressionDialog({ course, onClose }: { course: Course; onClose: () => void }) {
  const addImpression = useStore((s) => s.addImpression)
  const removeImpression = useStore((s) => s.removeImpression)
  const [date, setDate] = useState(todayIso())
  return (
    <Dialog
      title="Mündlicher Eindruck"
      wide
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button className="primary" onClick={onClose}>
            Fertig
          </button>
        </>
      }
    >
      <p className="hint imp-hint">Zählt nicht in die Note, sondern ist nur ein Hinweis für dich. Jeder Klick wird gleich gespeichert.</p>
      <label className="imp-date">
        Datum
        <input type="date" value={date} onChange={(e) => setDate(e.target.value || todayIso())} />
      </label>
      <ul className="imp-list">
        {course.students.map((s) => (
          <li key={s.id}>
            <span className="imp-name">
              <strong>{s.lastName}</strong>, {s.firstName}
            </span>
            <span className="imp-day">
              {(course.impressions?.[s.id] ?? [])
                .filter((i) => i.date === date)
                .map((i) => (
                  <button
                    key={i.id}
                    className={`imp-chip ${impressionClass(i.value)}`}
                    title="Löschen"
                    aria-label={`${s.firstName} ${s.lastName}: Eindruck ${impressionName(i.value)} löschen`}
                    onClick={() => removeImpression(course.id, s.id, i.id)}
                  >
                    {impressionSymbol(i.value)} ✕
                  </button>
                ))}
            </span>
            <ImpressionButtons label={`${s.firstName} ${s.lastName}`} onPick={(v) => addImpression(course.id, s.id, v, date)} />
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
