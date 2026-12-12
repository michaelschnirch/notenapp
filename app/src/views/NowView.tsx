import { useState } from 'react'
import { HALF_NOTES, formatGrade, gradeLevel } from '../lib/grading'
import { EVENT_LABELS, type Course, type EventKind, type Student } from '../lib/model'
import { todayIso, useStore } from '../lib/store'

type Mode = 'start' | 'oral' | 'note' | 'event'

/**
 * Startseite „Jetzt“ fürs Handy (B5–B7, F15): aktueller Kurs und Schnellaktionen.
 * Mündliche Note in drei Tipps: Aktion → Schüler → Punkte.
 */
export function NowView({ onOpenTable, onNewCourse }: { onOpenTable: () => void; onNewCourse: () => void }) {
  const allCourses = useStore((s) => s.data.courses)
  // Im Unterricht nur aktuelle Kurse, archivierte sind nur lesbar (F22)
  const courses = allCourses.filter((c) => !c.archived)
  const lastId = useStore((s) => s.data.settings.lastCourseId)
  const updateSettings = useStore((s) => s.updateSettings)
  const quickOral = useStore((s) => s.quickOral)
  const addStudentNote = useStore((s) => s.addStudentNote)
  const addEvent = useStore((s) => s.addEvent)
  const course = courses.find((c) => c.id === lastId) ?? courses[0]
  const [mode, setMode] = useState<Mode>('start')
  const [student, setStudent] = useState<Student | null>(null)
  const [text, setText] = useState('')
  const [half, setHalf] = useState(false)

  if (!course) return null
  const today = todayIso()
  const todayOral = course.assessments.filter((a) => a.type === 'Mündlich' && a.date === today)

  const back = () => {
    if (student) setStudent(null)
    else setMode('start')
  }

  return (
    <div className="now">
      <div className="chips" role="tablist" aria-label="Kurs">
        {courses.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={c.id === course.id}
            className={c.id === course.id ? 'chip on' : 'chip'}
            onClick={() => {
              updateSettings({ lastCourseId: c.id })
              setStudent(null)
            }}
          >
            {c.name}
          </button>
        ))}
        <button className="chip add" onClick={onNewCourse} aria-label="Neuen Kurs anlegen">
          + Kurs
        </button>
      </div>

      {mode === 'start' && (
        <>
          <TodayCard course={course} oralIds={todayOral.map((a) => a.id)} />
        <div className="quick">
          <button className="big primary" onClick={() => setMode('oral')}>
            <span className="big-ico">🗣️</span> Mündliche Note
          </button>
          <button className="big" onClick={() => setMode('event')}>
            <span className="big-ico">🚪</span> Fehlzeit / Hausaufgabe
          </button>
          <button className="big" onClick={() => setMode('note')}>
            <span className="big-ico">📝</span> Notiz
          </button>
          <button className="big" onClick={onOpenTable}>
            <span className="big-ico">▦</span> Notentabelle
          </button>
        </div>
        </>
      )}

      {mode !== 'start' && (
        <div className="flow">
          <div className="flow-head">
            <button className="secondary" onClick={back}>
              ‹ Zurück
            </button>
            <strong>
              {mode === 'oral' ? 'Mündliche Note' : mode === 'event' ? 'Fehlzeit / Hausaufgabe' : 'Notiz'}
              {student && ` · ${student.firstName} ${student.lastName}`}
            </strong>
          </div>

          {!student && (
            <StudentGrid
              course={course}
              badge={(s) => {
                // zuletzt heute erfasste mündliche Note
                const p = todayOral.map((a) => course.grades[a.id]?.[s.id]?.points).filter((x) => x != null).pop()
                return mode === 'oral' && p != null ? p : null
              }}
              onPick={setStudent}
            />
          )}

          {student && mode === 'oral' && (
            <>
              <div className="pad-mode" role="group" aria-label="Ganze oder halbe Werte">
                <button className={half ? 'chip' : 'chip on'} aria-pressed={!half} onClick={() => setHalf(false)}>
                  Ganze
                </button>
                <button className={half ? 'chip on' : 'chip'} aria-pressed={half} onClick={() => setHalf(true)}>
                  {course.system === 'viertel' ? 'Viertel' : course.system === 'noten' ? 'Halbe Noten' : 'Halbe Punkte'}
                </button>
              </div>
              <div className="pad" aria-label="Punkte wählen">
                {padValues(course, half).map((p) => (
                  <button
                    key={p}
                    className={`pad-btn lvl-${gradeLevel(p)}`}
                    onClick={() => {
                      quickOral(course.id, student.id, p)
                      setStudent(null)
                    }}
                  >
                    {formatGrade(p, course.system)}
                  </button>
                ))}
              </div>
            </>
          )}

          {student && mode === 'event' && (
            <div className="quick" aria-label="Was eintragen?">
              {(Object.keys(EVENT_LABELS) as EventKind[]).map((k) => (
                <button
                  key={k}
                  className="big"
                  onClick={() => {
                    addEvent(course.id, student.id, k)
                    setStudent(null)
                  }}
                >
                  <span className="big-ico">{EVENT_ICONS[k]}</span> {EVENT_LABELS[k]}
                </button>
              ))}
            </div>
          )}

          {student && mode === 'note' && (
            <div className="note-form">
              <textarea autoFocus rows={4} placeholder="Was ist dir aufgefallen?" value={text} onChange={(e) => setText(e.target.value)} />
              <button
                className="big primary"
                disabled={!text.trim()}
                onClick={() => {
                  addStudentNote(course.id, student.id, text.trim())
                  setText('')
                  setStudent(null)
                }}
              >
                Speichern
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export const EVENT_ICONS: Record<EventKind, string> = { 'fehlt-e': '🩺', 'fehlt-u': '⛔', hausaufgabe: '📚' }

/** Werte für das Tipp-Feld: ganze Punkte 15…0 oder halbe Werte (14,5…0,5 bzw. Noten 1,5…5,5). */
function padValues(course: Course, half: boolean): number[] {
  if (course.system === 'viertel')
    return half ? Array.from({ length: 21 }, (_, k) => (20 - k) * 0.75) : [15, 12, 9, 6, 3, 0] // alle Viertel bzw. ganze Noten 1–6
  if (!half) return Array.from({ length: 16 }, (_, i) => 15 - i)
  if (course.system === 'noten') return HALF_NOTES.map((h) => h.points)
  return Array.from({ length: 15 }, (_, i) => 14.5 - i)
}

function StudentGrid({ course, badge, onPick }: { course: Course; badge: (s: Student) => number | null; onPick: (s: Student) => void }) {
  return (
    <div className="sgrid">
      {course.students.map((s) => {
        const b = badge(s)
        return (
          <button key={s.id} className="stile" onClick={() => onPick(s)}>
            <span className="first">{s.firstName}</span>
            <span className="last">{s.lastName}</span>
            {b !== null && <span className={`tbadge lvl-${gradeLevel(b)}`}>{formatGrade(b, course.system)}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Überblick „Heute“: was in diesem Kurs heute schon erfasst wurde. */
function TodayCard({ course, oralIds }: { course: Course; oralIds: string[] }) {
  const today = todayIso()
  const oral = course.students.flatMap((s) =>
    oralIds.flatMap((aid) => {
      const p = course.grades[aid]?.[s.id]?.points
      return p == null ? [] : [{ s, p, aid }]
    }),
  )
  const notes = course.students.flatMap((s) => (course.studentNotes[s.id] ?? []).filter((n) => n.date === today).map((n) => ({ s, n })))
  const events = course.students.flatMap((s) => (course.events?.[s.id] ?? []).filter((e) => e.date === today).map((e) => ({ s, e })))
  return (
    <section className="today card">
      <div className="today-head">
        <div>
          <h2>{course.name}</h2>
          <p className="hint">
            {course.subject ? `${course.subject} · ` : ''}
            {course.students.length} Schüler · {course.assessments.length} Leistungen
          </p>
        </div>
        <span className="today-date">{new Date().toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
      </div>
      {oral.length === 0 && notes.length === 0 && events.length === 0 ? (
        <p className="hint today-empty">Heute noch nichts erfasst.</p>
      ) : (
        <ul className="today-list">
          {oral.map(({ s, p, aid }) => (
            <li key={'o' + s.id + aid}>
              <span>
                {s.firstName} {s.lastName}
              </span>
              <span className={`pill lvl-${gradeLevel(p)}`}>{formatGrade(p, course.system)}</span>
            </li>
          ))}
          {events.map(({ s, e }) => (
            <li key={'e' + e.id}>
              <span>
                {s.firstName} {s.lastName}: <span className="hint">{EVENT_LABELS[e.kind]}</span>
              </span>
              <span aria-hidden="true">{EVENT_ICONS[e.kind]}</span>
            </li>
          ))}
          {notes.map(({ s, n }) => (
            <li key={'n' + n.id}>
              <span>
                {s.firstName}: <span className="hint">{n.text}</span>
              </span>
              <span aria-hidden="true">📝</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
