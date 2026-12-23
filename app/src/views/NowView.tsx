import { useState } from 'react'
import { GradePad } from '../components/GradePad'
import { formatGrade, gradeLevel } from '../lib/grading'
import { ImpressionButtons } from '../components/ImpressionButtons'
import { impressionClass, impressionSymbol } from '../lib/impressions'
import { EVENT_LABELS, type Course, type EventKind, type Student } from '../lib/model'
import { todayIso, useStore } from '../lib/store'

type Mode = 'start' | 'oral' | 'impression' | 'note' | 'event'
const MODE_TITLES: Record<Exclude<Mode, 'start'>, string> = {
  oral: 'Mündliche Note',
  impression: 'Mündlicher Eindruck',
  event: 'Fehlzeit / Hausaufgabe',
  note: 'Notiz',
}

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
  const addImpression = useStore((s) => s.addImpression)
  const course = courses.find((c) => c.id === lastId) ?? courses[0]
  const [mode, setMode] = useState<Mode>('start')
  const [student, setStudent] = useState<Student | null>(null)
  const [text, setText] = useState('')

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
          <button className="big" onClick={() => setMode('impression')}>
            <span className="big-ico">👂</span> Mündlicher Eindruck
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
              {MODE_TITLES[mode]}
              {student && ` · ${student.firstName} ${student.lastName}`}
            </strong>
          </div>

          {!student && (
            <StudentGrid
              course={course}
              badge={(s) => {
                // zuletzt heute erfasste mündliche Note bzw. heutiger Eindruck
                if (mode === 'oral') {
                  const p = todayOral.map((a) => course.grades[a.id]?.[s.id]?.points).filter((x) => x != null).pop()
                  return p == null ? null : { text: formatGrade(p, course.system), cls: `lvl-${gradeLevel(p)}` }
                }
                if (mode === 'impression') {
                  const list = (course.impressions?.[s.id] ?? []).filter((i) => i.date === today)
                  if (!list.length) return null
                  return { text: list.map((i) => impressionSymbol(i.value)).join(' '), cls: impressionClass(list[list.length - 1].value) }
                }
                return null
              }}
              onPick={setStudent}
            />
          )}

          {student && mode === 'oral' && (
            <>
              <GradePad
                system={course.system}
                onPick={(p) => {
                  quickOral(course.id, student.id, p)
                  setStudent(null)
                }}
              />
            </>
          )}

          {student && mode === 'impression' && (
            <>
              <ImpressionButtons
                large
                label="Eindruck"
                onPick={(v) => {
                  addImpression(course.id, student.id, v)
                  setStudent(null)
                }}
              />
              <p className="hint">Zählt nicht in die Note, sondern ist nur ein Hinweis für dich.</p>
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

function StudentGrid({ course, badge, onPick }: { course: Course; badge: (s: Student) => { text: string; cls: string } | null; onPick: (s: Student) => void }) {
  return (
    <div className="sgrid">
      {course.students.map((s) => {
        const b = badge(s)
        return (
          <button key={s.id} className="stile" onClick={() => onPick(s)}>
            <span className="first">{s.firstName}</span>
            <span className="last">{s.lastName}</span>
            {b !== null && <span className={`tbadge ${b.cls}`}>{b.text}</span>}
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
  const impressions = course.students.flatMap((s) => (course.impressions?.[s.id] ?? []).filter((i) => i.date === today).map((i) => ({ s, i })))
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
      {oral.length === 0 && impressions.length === 0 && notes.length === 0 && events.length === 0 ? (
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
          {impressions.map(({ s, i }) => (
            <li key={'i' + i.id}>
              <span>
                {s.firstName} {s.lastName}: <span className="hint">Eindruck</span>
              </span>
              <span className={`pill ${impressionClass(i.value)}`}>{impressionSymbol(i.value)}</span>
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
