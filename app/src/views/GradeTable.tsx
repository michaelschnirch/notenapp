import { useEffect, useRef, useState } from 'react'
import { assessmentStats, categoryAverage, finalGrade, totalAverage } from '../lib/calc'
import { GradePad } from '../components/GradePad'
import { checkGradeInput, formatAverage, formatGrade, gradeLevel, pointsToNote } from '../lib/grading'
import { padActive } from '../lib/keypad'
import { hasImpressions, impressionClass, impressionSymbol, impressionSummary } from '../lib/impressions'
import { SORT_LABELS, type Assessment, type Course, type Student } from '../lib/model'
import { useStore } from '../lib/store'

interface Props {
  course: Course
  onEditAssessment: (id: string) => void
  onOpenStudent: (id: string) => void
  onNewAssessment: () => void
  onEditCategories: () => void
  onEnterTasks: (assessmentId: string) => void
  onSortStudents: () => void
  onImpressions: () => void
}

const TYPE_SHORT: Record<string, string> = {
  Klausur: 'KL',
  'GFS/Referat': 'GFS',
  Mündlich: 'MÜ',
  Test: 'T',
  Sonstiges: 'S',
}

const cellInput = (r: number, c: number) => document.querySelector<HTMLInputElement>(`input[data-r="${r}"][data-c="${c}"]`)

function focusCell(r: number, c: number, select = true) {
  const el = cellInput(r, c)
  if (el) {
    el.focus()
    if (select) el.select()
    else el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}

/** Notentabelle wie in Excel (B1, B2): Schüler als Zeilen, Leistungen als Spalten, Durchschnitte rechts. */
export function GradeTable({ course, onEditAssessment, onOpenStudent, onNewAssessment, onEditCategories, onEnterTasks, onSortStudents, onImpressions }: Props) {
  const colorCoding = useStore((s) => s.data.settings.colorCoding)
  const moveAssessment = useStore((s) => s.moveAssessment)
  const setGradeNote = useStore((s) => s.setGradeNote)
  const setGrade = useStore((s) => s.setGrade)
  const gradeInput = useStore((s) => s.data.settings.gradeInput)
  // Tastenfeld statt Bildschirmtastatur (Issue 17); „kbd“ = Ausweg über die Tastatur
  const [kbd, setKbd] = useState(false)
  const [inputError, setInputError] = useState<string | null>(null)
  const pad = padActive(gradeInput) && !course.archived && !kbd
  const [sel, setSel] = useState<{ a: string; s: string } | null>(null)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<number | null>(null)
  const sys = course.system
  const showImpressions = hasImpressions(course)

  const selA = sel && course.assessments.find((a) => a.id === sel.a)
  const selS = sel && course.students.find((s) => s.id === sel.s)
  const selG = sel ? course.grades[sel.a]?.[sel.s] : undefined
  const selR = selS ? course.students.indexOf(selS) : -1
  const selC = selA ? course.assessments.indexOf(selA) : -1
  const padOpen = pad && !!selA && !!selS
  // Handy: Kopfbereich ausblenden, solange das Tastenfeld offen ist, damit genug Tabelle sichtbar bleibt.
  useEffect(() => {
    document.body.classList.toggle('pad-open', padOpen)
    return () => document.body.classList.remove('pad-open')
  }, [padOpen])

  /** Tastenfeld: zur nächsten Zeile derselben Spalte; nach der letzten schließen. */
  const next = () => {
    if (selR + 1 < course.students.length) {
      setSel({ a: sel!.a, s: course.students[selR + 1].id })
      focusCell(selR + 1, selC, false)
    } else closePad()
  }
  const closePad = () => {
    setSel(null)
    ;(document.activeElement as HTMLElement | null)?.blur?.()
  }
  const useKeyboard = () => {
    // Direkt im Tipp-Ereignis freischalten und fokussieren, sonst zeigt iOS keine Tastatur.
    const el = cellInput(selR, selC)
    setKbd(true)
    if (el) {
      el.readOnly = false
      el.focus()
      el.select()
    }
  }

  if (course.students.length === 0) {
    return <div className="empty">Noch keine Schüler. Füge oben über „Schüler“ eine Liste ein.</div>
  }

  return (
    <div className="table-area">
      <div className="table-scroll">
        <table className="grades">
          <thead>
            <tr>
              <th className="sticky-col name-col">
                <button className="th-btn" disabled={course.archived} onClick={onSortStudents} title="Schülerliste sortieren">
                  <span className="th-title">Name{!course.archived && ' ⇅'}</span>
                  <span className="th-meta">{SORT_LABELS[course.studentSort ?? 'name']}</span>
                </button>
              </th>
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
              {showImpressions && (
                <th className="sum cat-th">
                  <button className="th-btn" disabled={course.archived} onClick={onImpressions} title="Mündlicher Eindruck, zählt nicht in die Note">
                    <span className="th-title">Eindruck</span>
                    <span className="th-meta">zählt nicht</span>
                  </button>
                </th>
              )}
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
              const imp = impressionSummary(course.impressions?.[s.id])
              return (
                <tr key={s.id} className={sel?.s === s.id ? 'row-sel' : ''}>
                  <th className="sticky-col name-col" scope="row">
                    <button className="name-btn" onClick={() => onOpenStudent(s.id)}>
                      <span className="last">{s.lastName}</span>, {s.firstName}
                      {s.className && <span className="class-tag">{s.className}</span>}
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
                      pad={pad}
                      onFocus={() => setSel({ a: a.id, s: s.id })}
                      onOpenTasks={() => onEnterTasks(a.id)}
                      onError={setInputError}
                    />
                  ))}
                  <td className="add-col" />
                  {showImpressions && (
                    <td className="sum num" title={imp?.detail}>
                      {imp && (
                        <>
                          <span className={`pill ${colorCoding ? impressionClass(imp.value) : ''}`}>{impressionSymbol(imp.value)}</span>{' '}
                          <span className="imp-count">{imp.count}×</span>
                        </>
                      )}
                    </td>
                  )}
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
      {pad && selA && selS ? (
        <div className="padbar" role="group" aria-label="Note eingeben">
          <div className="padbar-head">
            <span className="cellbar-info">
              <strong>
                {selS.firstName} {selS.lastName}
              </strong>{' '}
              · {selA.title}
              {selG?.points != null && ` · ${formatGrade(selG.points, sys)}`}
            </span>
            <button type="button" className="secondary small" onClick={closePad} aria-label="Tastenfeld schließen">
              ✕
            </button>
          </div>
          {selA.tasks?.length ? (
            <button className="primary" onClick={() => onEnterTasks(selA.id)}>
              Aufgabenpunkte eintragen
            </button>
          ) : (
            <GradePad
              compact
              system={sys}
              current={selG?.points}
              onPick={(p) => {
                setGrade(course.id, selA.id, selS.id, p)
                next()
              }}
              extra={
                <>
                  <button type="button" className="chip" disabled={selG?.points == null} onClick={() => setGrade(course.id, selA.id, selS.id, null)}>
                    Löschen
                  </button>
                  <button type="button" className="chip" onClick={next}>
                    Weiter ↓
                  </button>
                </>
              }
            />
          )}
          <div className="padbar-foot">
            <NoteInput key={sel!.a + sel!.s} value={selG?.note ?? ''} onSave={(t) => setGradeNote(course.id, selA.id, selS.id, t)} />
            {!selA.tasks?.length && (
              <button type="button" className="secondary small" onClick={useKeyboard}>
                Tastatur
              </button>
            )}
          </div>
        </div>
      ) : (
      <div className="cellbar">
        {inputError && (
          <p className="input-error" role="alert">
            <strong>Nicht übernommen:</strong> {inputError}
          </p>
        )}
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
            {kbd && (
              <button type="button" className="secondary small" onClick={() => setKbd(false)}>
                Tastenfeld
              </button>
            )}
          </>
        ) : (
          <span className="hint">
            {course.archived ? (
              'Archivierter Kurs: nur lesbar.'
            ) : pad ? (
              'Zelle antippen und Note im Tastenfeld wählen. Danach geht es automatisch zur nächsten Zeile.'
            ) : (
              <>
                Zelle anklicken und {sys === 'punkte' ? 'Punkte (0–15)' : 'die Note'} tippen. Enter/Tab/Pfeiltasten springen weiter.{' '}
                {sys === 'punkte' ? 'Auch eine Note wie „2-“' : sys === 'viertel' ? 'Auch „2-“, „2-3“, „2,25“' : 'Auch „2+“ oder „2-“'} oder „73%“ geht.
              </>
            )}
          </span>
        )}
      </div>
      )}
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
  /** Tastenfeld aktiv: Zelle nur auswählen, keine Bildschirmtastatur */
  pad?: boolean
  onFocus: () => void
  onOpenTasks?: () => void
  /** Fehlermeldung bei ungültiger Eingabe (null = Fehler behoben) */
  onError: (msg: string | null) => void
}

function GradeCell({ course, a, s, r, c, colorCoding, pad, onFocus, onOpenTasks, onError }: CellProps) {
  const setGrade = useStore((st) => st.setGrade)
  const g = course.grades[a.id]?.[s.id]
  const shown = formatGrade(g?.points, course.system)
  const [draft, setDraft] = useState(shown)
  const [bad, setBad] = useState(false)
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current || pad) setDraft(shown)
  }, [shown, pad])

  /**
   * Eingabe prüfen und übernehmen. Passt sie nicht zur Notenskala, wird sie nicht angenommen
   * und eine Fehlermeldung bittet um Korrektur. Mit `stay` bleibt der Text zum Verbessern stehen.
   */
  const commit = (stay = false): boolean => {
    if (draft === shown) {
      if (bad) {
        setBad(false)
        onError(null)
      }
      return true
    }
    const r = checkGradeInput(draft, course.system, course.gradingKey)
    if ('error' in r) {
      setBad(true)
      onError(r.error)
      if (!stay) setDraft(shown)
      return false
    }
    setBad(false)
    onError(null)
    setGrade(course.id, a.id, s.id, r.points)
    setDraft(formatGrade(r.points, course.system))
    return true
  }
  /** Bei ungültiger Eingabe in der Zelle bleiben, sonst weiterspringen. */
  const commitAndGo = (el: HTMLInputElement, go: () => void) => {
    if (commit(true)) go()
    else el.select()
  }

  const lvl = colorCoding ? gradeLevel(g?.points) : null
  return (
    <td className={`cell ${lvl ? 'lvl-' + lvl : ''} ${bad ? 'bad' : ''} ${g?.note ? 'has-note' : ''}`} title={g?.note}>
      <input
        data-r={r}
        data-c={c}
        inputMode={pad ? 'none' : course.system === 'punkte' ? 'decimal' : 'text'}
        autoComplete="off"
        aria-label={`${s.lastName}, ${s.firstName}: ${a.title}`}
        value={draft}
        readOnly={pad || course.archived || !!a.tasks?.length}
        title={a.tasks?.length ? 'Note aus Aufgabenpunkten. Enter öffnet die Eingabe.' : undefined}
        aria-invalid={bad || undefined}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => {
          focused.current = true
          if (!pad) e.target.select()
          onFocus()
        }}
        onBlur={() => {
          focused.current = false
          if (!pad) commit()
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
            commitAndGo(el, () => focusCell(e.shiftKey && e.key === 'Enter' ? r - 1 : r + 1, c))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            commitAndGo(el, () => focusCell(r - 1, c))
          } else if (e.key === 'ArrowRight' && (atEnd || allSel)) {
            e.preventDefault()
            commitAndGo(el, () => focusCell(r, c + 1))
          } else if (e.key === 'ArrowLeft' && (atStart || allSel)) {
            e.preventDefault()
            commitAndGo(el, () => focusCell(r, c - 1))
          } else if (e.key === 'Escape') {
            setDraft(shown)
            setBad(false)
            onError(null)
            el.blur()
          }
        }}
      />
    </td>
  )
}
