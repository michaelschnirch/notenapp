import { useState } from 'react'
import { formatGrade, gradeLevel } from '../lib/grading'
import type { Course, Student } from '../lib/model'
import { todayIso, useStore } from '../lib/store'

type Mode = 'start' | 'oral' | 'note'

/**
 * Startseite „Jetzt“ fürs Handy (B5–B7, F15): aktueller Kurs und Schnellaktionen.
 * Mündliche Note in drei Tipps: Aktion → Schüler → Punkte.
 */
export function NowView({ onOpenTable }: { onOpenTable: () => void }) {
  const courses = useStore((s) => s.data.courses)
  const lastId = useStore((s) => s.data.settings.lastCourseId)
  const updateSettings = useStore((s) => s.updateSettings)
  const quickOral = useStore((s) => s.quickOral)
  const addStudentNote = useStore((s) => s.addStudentNote)
  const course = courses.find((c) => c.id === lastId) ?? courses[0]
  const [mode, setMode] = useState<Mode>('start')
  const [student, setStudent] = useState<Student | null>(null)
  const [text, setText] = useState('')

  if (!course) return null
  const today = todayIso()
  const todayOral = course.assessments.find((a) => a.type === 'Mündlich' && a.date === today)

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
      </div>

      {mode === 'start' && (
        <div className="quick">
          <h2>{course.name}</h2>
          <p className="hint">
            {course.subject} · {course.students.length} Schüler
          </p>
          <button className="big primary" onClick={() => setMode('oral')}>
            <span className="big-ico">🗣️</span> Mündliche Note
          </button>
          <button className="big" onClick={() => setMode('note')}>
            <span className="big-ico">📝</span> Notiz
          </button>
          <button className="big" onClick={onOpenTable}>
            <span className="big-ico">▦</span> Notentabelle
          </button>
        </div>
      )}

      {mode !== 'start' && (
        <div className="flow">
          <div className="flow-head">
            <button className="secondary" onClick={back}>
              ‹ Zurück
            </button>
            <strong>
              {mode === 'oral' ? 'Mündliche Note' : 'Notiz'}
              {student && ` · ${student.firstName} ${student.lastName}`}
            </strong>
          </div>

          {!student && (
            <StudentGrid
              course={course}
              badge={(s) => {
                const p = todayOral ? course.grades[todayOral.id]?.[s.id]?.points : undefined
                return mode === 'oral' && p != null ? p : null
              }}
              onPick={setStudent}
            />
          )}

          {student && mode === 'oral' && (
            <div className="pad" aria-label="Punkte wählen">
              {Array.from({ length: 16 }, (_, i) => 15 - i).map((p) => (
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
