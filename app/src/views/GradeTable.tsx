import { useEffect, useRef, useState } from 'react'
import { assessmentStats, categoryAverage, finalGrade, totalAverage } from '../lib/calc'
import { formatAverage, formatGrade, gradeLevel, parseGradeInput, pointsToNote } from '../lib/grading'
import type { Assessment, Course, Student } from '../lib/model'
import { useStore } from '../lib/store'

interface Props {
  course: Course
  onEditAssessment: (id: string) => void
  onOpenStudent: (id: string) => void
  onNewAssessment: () => void
  onEditCategories: () => void
  onEnterTasks: (assessmentId: string) => void
}

const TYPE_SHORT: Record<string, string> = {
  Klausur: 'KL',
  'GFS/Referat': 'GFS',
  Mündlich: 'MÜ',
  Test: 'T',
  Sonstiges: 'S',
}

function focusCell(r: number, c: number) {
  const el = document.querySelector<HTMLInputElement>(`input[data-r="${r}"][data-c="${c}"]`)
  if (el) {
    el.focus()
    el.select()
  }
}

/** Notentabelle wie in Excel (B1, B2): Schüler als Zeilen, Leistungen als Spalten, Durchschnitte rechts. */
export function GradeTable({ course, onEditAssessment, onOpenStudent, onNewAssessment, onEditCategories, onEnterTasks }: Props) {
  const colorCoding = useStore((s) => s.data.settings.colorCoding)
  const moveAssessment = useStore((s) => s.moveAssessment)
  const setGradeNote = useStore((s) => s.setGradeNote)
  const [sel, setSel] = useState<{ a: string; s: string } | null>(null)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<number | null>(null)
  const sys = course.system

  const selA = sel && course.assessments.find((a) => a.id === sel.a)
  const selS = sel && course.students.find((s) => s.id === sel.s)
  const selG = sel ? course.grades[sel.a]?.[sel.s] : undefined

  if (course.students.length === 0) {
    return <div className="empty">Noch keine Schüler. Füge oben über „Schüler“ eine Liste ein.</div>
  }

  return (
    <div className="table-area">
      <div className="table-scroll">
        <table className="grades">
          <thead>
            <tr>
              <th className="sticky-col name-col">Name</th>
              {course.assessments.map((a, i) => {
                const st = assessmentStats(course, a.id)
                return (
                  <th
                    key={a.id}
                    className={`acol ${dragOver === i ? 'drop' : ''} ${sel?.a === a.id ? 'col-sel' : ''}`}
                    draggable={!course.archived}
                    onDragStart={() => setDragFrom(i)}
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDragOver(i)
                    }}
                    onDragLeave={() => setDragOver(null)}
                    onDrop={() => {
                      if (dragFrom !== null && dragFrom !== i) moveAssessment(course.id, dragFrom, i)
                      setDragFrom(null)
                      setDragOver(null)
                    }}
                    title="Klicken zum Bearbeiten, ziehen zum Verschieben"
                  >
                    <button className="th-btn" onClick={() => onEditAssessment(a.id)}>
                      <span className="th-title">{a.title}</span>
                      <span className="th-meta">
                        {TYPE_SHORT[a.type]} · ×{a.factor} · Ø {formatAverage(st.average, sys)}
                      </span>
                    </button>
                  </th>
                )
              })}
              <th className="add-col">
                {!course.archived && (
                  <button className="add-btn" onClick={onNewAssessment} title="Neue Leistung" aria-label="Neue Leistung">
                    +
                  </button>
                )}
              </th>
              {course.categories.map((c) => (
                <th key={c.id} className="sum cat-th">
                  <button className="th-btn" onClick={onEditCategories} title="Kategorien und Gewichtung ändern">
                    <span className="th-title">Ø {c.name}</span>
                    <span className="th-meta">{c.weight} %</span>
                  </button>
                </th>
              ))}
              <th className="sum">Ø Gesamt</th>
              <th className="sum final">Zeugnis</th>
            </tr>
          </thead>
          <tbody>
            {course.students.map((s, r) => {
              const fg = finalGrade(course, s.id)
              const lvl = colorCoding ? gradeLevel(fg.final) : null
              return (
                <tr key={s.id} className={sel?.s === s.id ? 'row-sel' : ''}>
                  <th className="sticky-col name-col" scope="row">
                    <button className="name-btn" onClick={() => onOpenStudent(s.id)}>
                      <span className="last">{s.lastName}</span>, {s.firstName}
                    </button>
                  </th>
                  {course.assessments.map((a, c) => (
                    <GradeCell
                      key={a.id}
                      course={course}
                      a={a}
                      s={s}
                      r={r}
                      c={c}
                      colorCoding={colorCoding}
                      onFocus={() => setSel({ a: a.id, s: s.id })}
                      onOpenTasks={() => onEnterTasks(a.id)}
                    />
                  ))}
                  <td className="add-col" />
                  {course.categories.map((c) => (
                    <td key={c.id} className="sum num">
                      {formatAverage(categoryAverage(course, s.id, c.id), sys, course.rounding)}
                    </td>
                  ))}
                  <td className="sum num">{formatAverage(totalAverage(course, s.id), sys, course.rounding)}</td>
                  <td className={`sum final num ${lvl ? 'lvl-' + lvl : ''}`}>
                    <button className="final-btn" onClick={() => onOpenStudent(s.id)} title={fg.reason}>
                      {fg.final === null ? '–' : formatGrade(fg.final, sys)}
                      {fg.overridden && <span className="badge" aria-label="überschrieben">✎</span>}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="cellbar">
        {selA && selS ? (
          <>
            <span className="cellbar-info">
              <strong>
                {selS.firstName} {selS.lastName}
              </strong>{' '}
              · {selA.title}
              {selG?.points != null &&
                ` · ${sys === 'punkte' ? `${formatGrade(selG.points, 'punkte')} P. (${pointsToNote(selG.points)})` : formatGrade(selG.points, sys)}`}
            </span>
            {selA.tasks?.length ? (
              <button className="secondary small" onClick={() => onEnterTasks(selA.id)}>
                Aufgabenpunkte {course.archived ? 'ansehen' : 'eintragen'}
              </button>
            ) : null}
            <NoteInput
              key={sel!.a + sel!.s}
              readOnly={course.archived}
              value={selG?.note ?? ''}
              onSave={(t) => setGradeNote(course.id, selA.id, selS.id, t)}
            />
          </>
        ) : (
          <span className="hint">
            {course.archived ? 'Archivierter Kurs: nur lesbar.' : <>Zelle anklicken und Punkte tippen. Enter/Tab/Pfeiltasten springen weiter. Auch „10,5“, „2-“, „2,5“ bzw. „2-3“ (halbe Note) oder „73%“ geht.</>}
          </span>
        )}
      </div>
    </div>
  )
}

function NoteInput({ value, onSave, readOnly }: { value: string; onSave: (t: string) => void; readOnly?: boolean }) {
  const [v, setV] = useState(value)
  return (
    <input
      className="note-input"
      readOnly={readOnly}
      placeholder="Notiz zur Note …"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== value && onSave(v)}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  )
}

interface CellProps {
  course: Course
  a: Assessment
  s: Student
  r: number
  c: number
  colorCoding: boolean
  onFocus: () => void
  onOpenTasks?: () => void
}

function GradeCell({ course, a, s, r, c, colorCoding, onFocus, onOpenTasks }: CellProps) {
  const setGrade = useStore((st) => st.setGrade)
  const g = course.grades[a.id]?.[s.id]
  const shown = formatGrade(g?.points, course.system)
  const [draft, setDraft] = useState(shown)
  const [bad, setBad] = useState(false)
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current) setDraft(shown)
  }, [shown])

  const commit = (): boolean => {
    if (draft === shown) return true
    const p = parseGradeInput(draft, course.system, course.gradingKey)
    if (p === undefined) {
      setBad(true)
      setTimeout(() => setBad(false), 900)
      setDraft(shown)
      return false
    }
    setGrade(course.id, a.id, s.id, p)
    setDraft(formatGrade(p, course.system))
    return true
  }

  const lvl = colorCoding ? gradeLevel(g?.points) : null
  return (
    <td className={`cell ${lvl ? 'lvl-' + lvl : ''} ${bad ? 'bad' : ''} ${g?.note ? 'has-note' : ''}`} title={g?.note}>
      <input
        data-r={r}
        data-c={c}
        inputMode={course.system === 'punkte' ? 'decimal' : 'text'}
        autoComplete="off"
        aria-label={`${s.lastName}, ${s.firstName}: ${a.title}`}
        value={draft}
        readOnly={course.archived || !!a.tasks?.length}
        title={a.tasks?.length ? 'Note aus Aufgabenpunkten. Enter öffnet die Eingabe.' : undefined}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => {
          focused.current = true
          e.target.select()
          onFocus()
        }}
        onBlur={() => {
          focused.current = false
          commit()
        }}
        onKeyDown={(e) => {
          const el = e.currentTarget
          const atStart = el.selectionStart === 0 && el.selectionEnd === 0
          const atEnd = el.selectionStart === el.value.length
          const allSel = el.selectionStart === 0 && el.selectionEnd === el.value.length
          if (e.key === 'Enter' && a.tasks?.length && !course.archived && onOpenTasks) {
            e.preventDefault()
            onOpenTasks()
          } else if (e.key === 'Enter' || e.key === 'ArrowDown') {
            e.preventDefault()
            commit()
            focusCell(e.shiftKey && e.key === 'Enter' ? r - 1 : r + 1, c)
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            commit()
            focusCell(r - 1, c)
          } else if (e.key === 'ArrowRight' && (atEnd || allSel)) {
            e.preventDefault()
            commit()
            focusCell(r, c + 1)
          } else if (e.key === 'ArrowLeft' && (atStart || allSel)) {
            e.preventDefault()
            commit()
            focusCell(r, c - 1)
          } else if (e.key === 'Escape') {
            setDraft(shown)
            el.blur()
          }
        }}
      />
    </td>
  )
}
