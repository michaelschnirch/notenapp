import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { categoryAverage, finalGrade, totalAverage } from '../lib/calc'
import { formatAverage, formatGrade, gradeLevel } from '../lib/grading'
import type { Course } from '../lib/model'
import { useStore } from '../lib/store'

/** Schüler mit Durchschnitten, Zeugnisnote (überschreibbar mit Begründung, F11) und Notizen. */
export function StudentDialog({ course, id, onClose }: { course: Course; id: string; onClose: () => void }) {
  const s = course.students.find((x) => x.id === id)
  const setOverride = useStore((st) => st.setOverride)
  const updateStudent = useStore((st) => st.updateStudent)
  const removeStudent = useStore((st) => st.removeStudent)
  const fg = finalGrade(course, id)
  const colorCoding = useStore((st) => st.data.settings.colorCoding)
  const [lastName, setLastName] = useState(s?.lastName ?? '')
  const [firstName, setFirstName] = useState(s?.firstName ?? '')
  const [ovOn, setOvOn] = useState(fg.overridden)
  const [ovPoints, setOvPoints] = useState<number>(course.overrides[id]?.points ?? fg.suggested ?? 10)
  const [reason, setReason] = useState(course.overrides[id]?.reason ?? '')
  if (!s) return null
  const notes = course.studentNotes[id] ?? []
  const sys = course.system

  const save = () => {
    if (lastName !== s.lastName || firstName !== s.firstName) updateStudent(course.id, id, { lastName, firstName })
    if (ovOn) {
      if (!reason.trim()) return
      setOverride(course.id, id, { points: ovPoints, reason: reason.trim() })
    } else if (fg.overridden) setOverride(course.id, id, null)
    onClose()
  }

  return (
    <Dialog
      title={`${s.firstName} ${s.lastName}`}
      onClose={onClose}
      footer={
        <>
          <button
            className="danger-link"
            onClick={() => {
              removeStudent(course.id, id)
              onClose()
            }}
          >
            Aus Kurs entfernen
          </button>
          <span className="spacer" />
          <button className="secondary" onClick={onClose}>
            Abbrechen
          </button>
          <button className="primary" onClick={save} disabled={ovOn && !reason.trim()}>
            Speichern
          </button>
        </>
      }
    >
      <div className="grid2">
        <label>
          Nachname
          <input value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </label>
        <label>
          Vorname
          <input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        </label>
      </div>

      {course.assessments.length > 0 && (
        <table className="mini grades-of">
          <thead>
            <tr>
              <th>Leistung</th>
              <th className="num">Note</th>
              <th>Notiz</th>
            </tr>
          </thead>
          <tbody>
            {course.assessments.map((a) => {
              const g = course.grades[a.id]?.[id]
              const lvl = colorCoding ? gradeLevel(g?.points) : null
              return (
                <tr key={a.id}>
                  <td>
                    {a.title} <span className="hint">{a.date.split('-').reverse().join('.')}</span>
                  </td>
                  <td className="num">
                    <span className={`pill ${lvl ? 'lvl-' + lvl : ''}`}>{g?.points == null ? '–' : formatGrade(g.points, sys)}</span>
                  </td>
                  <td className="hint">{g?.note ?? ''}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}

      <table className="mini">
        <tbody>
          {course.categories.map((c) => (
            <tr key={c.id}>
              <td>
                Ø {c.name} ({c.weight} %)
              </td>
              <td className="num">{formatAverage(categoryAverage(course, id, c.id), sys)}</td>
            </tr>
          ))}
          <tr>
            <td>Ø Gesamt</td>
            <td className="num">{formatAverage(totalAverage(course, id), sys)}</td>
          </tr>
          <tr className="strong">
            <td>Vorschlag Zeugnisnote</td>
            <td className="num">{fg.suggested === null ? '–' : formatGrade(fg.suggested, sys)}</td>
          </tr>
        </tbody>
      </table>

      <label className="check">
        <input type="checkbox" checked={ovOn} onChange={(e) => setOvOn(e.target.checked)} />
        Zeugnisnote pädagogisch festlegen
      </label>
      {ovOn && (
        <div className="grid2">
          <label>
            Zeugnisnote
            <select value={ovPoints} onChange={(e) => setOvPoints(Number(e.target.value))}>
              {Array.from({ length: 16 }, (_, p) => 15 - p).map((p) => (
                <option key={p} value={p}>
                  {formatGrade(p, sys)}
                  {sys === 'punkte' ? ' Punkte' : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Begründung (Pflicht)
            <input value={reason} placeholder="z. B. deutliche Steigerung" onChange={(e) => setReason(e.target.value)} />
          </label>
        </div>
      )}

      {notes.length > 0 && (
        <section>
          <h3>Notizen</h3>
          <ul className="notes">
            {[...notes].reverse().map((n) => (
              <li key={n.id}>
                <span className="date">{n.date.split('-').reverse().join('.')}</span> {n.text}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Dialog>
  )
}
