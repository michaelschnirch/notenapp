import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { ProgressChart } from '../components/ProgressChart'
import { categoryAverage, eventCounts, finalGrade, totalAverage } from '../lib/calc'
import { formatAverage, formatGrade, gradeLevel } from '../lib/grading'
import { ImpressionButtons } from '../components/ImpressionButtons'
import { impressionClass, impressionSummary, impressionSymbol } from '../lib/impressions'
import { EVENT_LABELS, type Course, type EventKind, type Gender } from '../lib/model'
import { useStore } from '../lib/store'
import { EVENT_ICONS } from './NowView'

/**
 * Schülerprofil (F13): Noten, Durchschnitte, Leistungsverlauf, Zeugnisnote (überschreibbar mit Begründung, F11),
 * Fehlzeiten und Hausaufgaben (F16), Notizen und PDF fürs Elterngespräch (F20).
 */
export function StudentDialog({ course, id, onClose }: { course: Course; id: string; onClose: () => void }) {
  const s = course.students.find((x) => x.id === id)
  const setOverride = useStore((st) => st.setOverride)
  const updateStudent = useStore((st) => st.updateStudent)
  const removeStudent = useStore((st) => st.removeStudent)
  const addEvent = useStore((st) => st.addEvent)
  const removeEvent = useStore((st) => st.removeEvent)
  const addImpression = useStore((st) => st.addImpression)
  const removeImpression = useStore((st) => st.removeImpression)
  const removeStudentNote = useStore((st) => st.removeStudentNote)
  const ro = !!course.archived
  const fg = finalGrade(course, id)
  const colorCoding = useStore((st) => st.data.settings.colorCoding)
  const [lastName, setLastName] = useState(s?.lastName ?? '')
  const [firstName, setFirstName] = useState(s?.firstName ?? '')
  const [className, setClassName] = useState(s?.className ?? '')
  const [gender, setGender] = useState<Gender | ''>(s?.gender ?? '')
  const [ovOn, setOvOn] = useState(fg.overridden)
  const [ovPoints, setOvPoints] = useState<number>(course.overrides[id]?.points ?? fg.suggested ?? (course.system === 'viertel' ? 9 : 10))
  const [reason, setReason] = useState(course.overrides[id]?.reason ?? '')
  if (!s) return null
  const notes = course.studentNotes[id] ?? []
  const events = course.events?.[id] ?? []
  const impressions = course.impressions?.[id] ?? []
  const imp = impressionSummary(impressions)
  const counts = eventCounts(course, id)
  const pdf = async () => {
    const { exportStudentPdf } = await import('../lib/export')
    await exportStudentPdf(course, id)
  }
  const sys = course.system

  const save = () => {
    const next = { lastName, firstName, className: className.trim() || undefined, gender: gender || undefined }
    if (next.lastName !== s.lastName || next.firstName !== s.firstName || next.className !== s.className || next.gender !== s.gender)
      updateStudent(course.id, id, next)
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
        ro ? (
          <>
            <button className="secondary" onClick={pdf}>
              ⤓ PDF fürs Elterngespräch
            </button>
            <span className="spacer" />
            <button className="primary" onClick={onClose}>
              Schließen
            </button>
          </>
        ) : (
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
            <button className="secondary" onClick={pdf}>
              ⤓ PDF
            </button>
            <button className="secondary" onClick={onClose}>
              Abbrechen
            </button>
            <button className="primary" onClick={save} disabled={ovOn && !reason.trim()}>
              Speichern
            </button>
          </>
        )
      }
    >
      <div className="grid2">
        <label>
          Nachname
          <input value={lastName} disabled={ro} onChange={(e) => setLastName(e.target.value)} />
        </label>
        <label>
          Vorname
          <input value={firstName} disabled={ro} onChange={(e) => setFirstName(e.target.value)} />
        </label>
        <label>
          Klasse (freiwillig)
          <input value={className} disabled={ro} placeholder="z. B. 10a" onChange={(e) => setClassName(e.target.value)} />
        </label>
        <label>
          Geschlecht (freiwillig)
          <select value={gender} disabled={ro} onChange={(e) => setGender(e.target.value as Gender | '')}>
            <option value="">keine Angabe</option>
            <option value="w">weiblich</option>
            <option value="m">männlich</option>
            <option value="d">divers</option>
          </select>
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
              <td className="num">{formatAverage(categoryAverage(course, id, c.id), sys, course.rounding)}</td>
            </tr>
          ))}
          <tr>
            <td>Ø Gesamt</td>
            <td className="num">{formatAverage(totalAverage(course, id), sys, course.rounding)}</td>
          </tr>
          <tr className="strong">
            <td>Vorschlag Zeugnisnote</td>
            <td className="num">{fg.suggested === null ? '–' : formatGrade(fg.suggested, sys)}</td>
          </tr>
        </tbody>
      </table>

      <section>
        <h3>Mündlicher Eindruck</h3>
        <p className="hint">
          {imp ? (
            <>
              Tendenz <span className={`pill ${colorCoding ? impressionClass(imp.value) : ''}`}>{impressionSymbol(imp.value)}</span> aus{' '}
              {imp.count} {imp.count === 1 ? 'Eindruck' : 'Eindrücken'} ({imp.detail}).{' '}
            </>
          ) : (
            'Noch keiner festgehalten. '
          )}
          Zählt nicht in die Note.
        </p>
        {!ro && <ImpressionButtons label="Heute" onPick={(v) => addImpression(course.id, id, v)} />}
        {impressions.length > 0 && (
          <ul className="notes">
            {[...impressions].reverse().map((i) => (
              <li key={i.id}>
                <span className="date">{i.date.split('-').reverse().join('.')}</span> {impressionSymbol(i.value)}
                {!ro && (
                  <button className="x" aria-label="Eindruck löschen" onClick={() => removeImpression(course.id, id, i.id)}>
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3>Leistungsverlauf</h3>
        <ProgressChart course={course} studentId={id} />
      </section>

      <label className="check">
        <input type="checkbox" checked={ovOn} disabled={ro} onChange={(e) => setOvOn(e.target.checked)} />
        Zeugnisnote pädagogisch festlegen
      </label>
      {ovOn && (
        <div className="grid2">
          <label>
            Zeugnisnote
            <select value={ovPoints} onChange={(e) => setOvPoints(Number(e.target.value))}>
              {(sys === 'viertel' ? [15, 12, 9, 6, 3, 0] : Array.from({ length: 16 }, (_, p) => 15 - p)).map((p) => (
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

      <section>
        <h3>Fehlzeiten und Hausaufgaben</h3>
        <div className="event-counts">
          {(Object.keys(EVENT_LABELS) as EventKind[]).map((k) => (
            <button
              key={k}
              className="secondary small"
              disabled={ro}
              title={`Heute eintragen: ${EVENT_LABELS[k]}`}
              onClick={() => addEvent(course.id, id, k)}
            >
              {EVENT_ICONS[k]} {EVENT_LABELS[k]}: <strong>{counts[k]}</strong> {!ro && '＋'}
            </button>
          ))}
        </div>
        {events.length > 0 && (
          <ul className="notes">
            {[...events].reverse().map((e) => (
              <li key={e.id}>
                <span className="date">{e.date.split('-').reverse().join('.')}</span> {EVENT_LABELS[e.kind]}
                {!ro && (
                  <button className="x" aria-label="Eintrag löschen" onClick={() => removeEvent(course.id, id, e.id)}>
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {notes.length > 0 && (
        <section>
          <h3>Notizen</h3>
          <ul className="notes">
            {[...notes].reverse().map((n) => (
              <li key={n.id}>
                <span className="date">{n.date.split('-').reverse().join('.')}</span> {n.text}
                {!ro && (
                  <button className="x" aria-label="Notiz löschen" onClick={() => removeStudentNote(course.id, id, n.id)}>
                    ✕
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Dialog>
  )
}
