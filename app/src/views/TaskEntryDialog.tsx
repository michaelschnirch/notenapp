import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { deNumber, formatGrade, gradeLevel, taskSum } from '../lib/grading'
import type { Course } from '../lib/model'
import { useStore } from '../lib/store'

/**
 * Klausur mit Aufgabenpunkten erfassen (F8): Schüler als Zeilen, Aufgaben als Spalten.
 * Die Note ergibt sich aus der Summe über den Notenschlüssel des Kurses.
 */
export function TaskEntryDialog({ course, id, onClose }: { course: Course; id: string; onClose: () => void }) {
  const a = course.assessments.find((x) => x.id === id)
  const colorCoding = useStore((s) => s.data.settings.colorCoding)
  if (!a?.tasks?.length) return null
  const tasks = a.tasks
  const max = tasks.reduce((m, t) => m + t.max, 0)
  return (
    <Dialog
      title={`${a.title}: Aufgabenpunkte`}
      wide
      onClose={onClose}
      footer={
        <>
          <span className="hint">Tab springt zur nächsten Aufgabe, Enter zum nächsten Schüler.</span>
          <span className="spacer" />
          <button className="primary" onClick={onClose}>
            Fertig
          </button>
        </>
      }
    >
      <div className="task-table-wrap">
        <table className="mini task-table">
          <thead>
            <tr>
              <th className="name">Schüler</th>
              {tasks.map((t) => (
                <th key={t.id}>
                  {t.name}
                  <div className="hint">max. {deNumber(t.max)}</div>
                </th>
              ))}
              <th>
                Summe
                <div className="hint">von {deNumber(max)}</div>
              </th>
              <th>%</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {course.students.map((s, r) => {
              const g = course.grades[a.id]?.[s.id]
              const sum = taskSum(a, g?.taskPoints)
              const lvl = colorCoding ? gradeLevel(g?.points) : null
              return (
                <tr key={s.id}>
                  <td className="name">
                    {s.lastName}, {s.firstName}
                  </td>
                  {tasks.map((t, c) => (
                    <td key={t.id}>
                      <TaskInput
                        r={r}
                        c={c}
                        max={t.max}
                        readOnly={!!course.archived}
                        label={`${s.lastName}, ${s.firstName}: ${t.name}`}
                        value={g?.taskPoints?.[t.id]}
                        courseId={course.id}
                        assessmentId={a.id}
                        studentId={s.id}
                        taskId={t.id}
                      />
                    </td>
                  ))}
                  <td>{sum ? deNumber(sum.sum) : ''}</td>
                  <td>{sum && sum.max ? `${Math.floor((sum.sum / sum.max) * 1000 + 1e-9) / 10}`.replace('.', ',') : ''}</td>
                  <td>
                    {g?.points != null && <span className={`pill ${lvl ? 'lvl-' + lvl : ''}`}>{formatGrade(g.points, course.system)}</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Dialog>
  )
}

function TaskInput(p: {
  r: number
  c: number
  max: number
  readOnly: boolean
  label: string
  value: number | undefined
  courseId: string
  assessmentId: string
  studentId: string
  taskId: string
}) {
  const setTaskPoints = useStore((s) => s.setTaskPoints)
  const shown = p.value === undefined ? '' : deNumber(p.value)
  const [draft, setDraft] = useState(shown)
  const [bad, setBad] = useState(false)
  const commit = () => {
    if (draft === shown) return
    const t = draft.trim().replace(',', '.')
    if (t === '') return setTaskPoints(p.courseId, p.assessmentId, p.studentId, p.taskId, null)
    const n = Number(t)
    if (!Number.isFinite(n) || n < 0 || n > p.max || !Number.isInteger(n * 4)) {
      setBad(true)
      setTimeout(() => setBad(false), 900)
      setDraft(shown)
      return
    }
    setTaskPoints(p.courseId, p.assessmentId, p.studentId, p.taskId, n)
  }
  return (
    <input
      className={bad ? 'bad' : ''}
      inputMode="decimal"
      data-tr={p.r}
      data-tc={p.c}
      aria-label={p.label}
      title={`0 bis ${deNumber(p.max)}`}
      readOnly={p.readOnly}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          const next = document.querySelector<HTMLInputElement>(`input[data-tr="${p.r + (e.shiftKey ? -1 : 1)}"][data-tc="${p.c}"]`)
          if (next) next.focus()
          else e.currentTarget.blur()
        }
      }}
    />
  )
}
