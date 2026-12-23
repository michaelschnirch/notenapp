import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Dialog } from '../components/Dialog'
import { orderStudents } from '../lib/calc'
import { GENDERS, SORT_LABELS, STUDENT_SORTS, type Course, type Gender, type Student, type StudentSort } from '../lib/model'
import { useStore } from '../lib/store'

const GENDER_NAMES: Record<Gender, string> = { w: 'weiblich', m: 'männlich', d: 'divers' }

/**
 * Schülerliste sortieren (F23): alphabetisch, nach Geschlecht, nach Klasse oder von Hand.
 * Klasse und Geschlecht lassen sich hier für alle eintragen. Gespeichert wird erst mit „Speichern“,
 * damit die Zeilen beim Eintippen nicht wegspringen.
 */
export function StudentListDialog({ course, onClose }: { course: Course; onClose: () => void }) {
  const updateStudentList = useStore((s) => s.updateStudentList)
  const [rows, setRows] = useState<Student[]>(course.students)
  const [sort, setSort] = useState<StudentSort>(course.studentSort ?? 'name')
  const [manual, setManual] = useState<string[] | undefined>(course.studentOrder)
  const list = useRef<HTMLUListElement>(null)
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null)
  const stopDrag = useRef<(() => void) | null>(null)
  useEffect(() => () => stopDrag.current?.(), [])

  const pick = (next: StudentSort) => {
    // Erste eigene Reihenfolge beginnt mit dem, was gerade zu sehen ist
    const order = next === 'manual' ? (manual ?? rows.map((s) => s.id)) : manual
    setManual(order)
    setSort(next)
    setRows(orderStudents(rows, next, order))
  }
  /** Zeile verschieben; `to` ist die Lücke, vor der sie landen soll. Schaltet auf eigene Reihenfolge um. */
  const move = (from: number, to: number) => {
    if (to === from || to === from + 1 || to < 0 || to > rows.length) return
    const next = [...rows]
    const [s] = next.splice(from, 1)
    next.splice(to > from ? to - 1 : to, 0, s)
    setRows(next)
    setManual(next.map((x) => x.id))
    setSort('manual')
  }
  const edit = (id: string, patch: Partial<Student>) => setRows(rows.map((s) => (s.id === id ? { ...s, ...patch } : s)))

  /** Ziehen mit Maus oder Finger. Die Zeilen bleiben stehen, eine Linie zeigt das Ziel. */
  const startDrag = (e: ReactPointerEvent, from: number) => {
    if (e.button !== 0) return
    e.preventDefault()
    stopDrag.current?.()
    const scroller = list.current!.closest('.dialog-body')!
    let y = e.clientY
    let to = from
    const update = () => {
      const items = [...list.current!.children]
      const i = items.findIndex((el) => {
        const b = el.getBoundingClientRect()
        return y < b.top + b.height / 2
      })
      to = i < 0 ? items.length : i
      setDrag({ from, to })
    }
    // Am Rand der Liste weiterrollen
    const timer = setInterval(() => {
      const b = scroller.getBoundingClientRect()
      const by = y < b.top + 40 ? -10 : y > b.bottom - 40 ? 10 : 0
      if (!by) return
      scroller.scrollBy(0, by)
      update()
    }, 16)
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return
      y = ev.clientY
      update()
    }
    const stop = () => {
      clearInterval(timer)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', stop)
      stopDrag.current = null
      setDrag(null)
    }
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return
      stop()
      move(from, to)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', stop)
    stopDrag.current = stop
    setDrag({ from, to })
  }

  const save = () => {
    const details: Record<string, Pick<Student, 'gender' | 'className'>> = {}
    for (const s of rows) {
      const old = course.students.find((x) => x.id === s.id)
      const className = s.className?.trim() || undefined
      if (old && (old.gender !== s.gender || old.className !== className)) details[s.id] = { gender: s.gender, className }
    }
    updateStudentList(course.id, { sort, order: manual, details })
    onClose()
  }

  const missing =
    sort === 'class' ? rows.filter((s) => !s.className?.trim()).length : sort === 'gender' ? rows.filter((s) => !s.gender).length : 0

  return (
    <Dialog
      title="Schülerliste sortieren"
      wide
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button className="secondary" onClick={onClose}>
            Abbrechen
          </button>
          <button className="primary" onClick={save}>
            Speichern
          </button>
        </>
      }
    >
      <div className="seg" role="radiogroup" aria-label="Sortierung">
        {STUDENT_SORTS.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={sort === s} className={sort === s ? 'on' : ''} onClick={() => pick(s)}>
            {SORT_LABELS[s]}
          </button>
        ))}
      </div>
      <p className="hint sort-hint">
        {missing > 0
          ? `Noch ohne ${sort === 'class' ? 'Klasse' : 'Geschlecht'} (am Ende der Liste): ${missing}. Trage die Angabe unten ein; beim Speichern wird neu sortiert.`
          : 'Zum Verschieben am Griff ⠿ ziehen oder die Pfeile benutzen. Die Reihenfolge gilt überall im Kurs, auch im Export.'}
      </p>
      <ul className="sort-list" ref={list}>
        {rows.map((s, i) => {
          const name = `${s.firstName} ${s.lastName}`
          const target = drag && drag.to !== drag.from && drag.to !== drag.from + 1
          return (
            <li
              key={s.id}
              className={[
                drag?.from === i ? 'dragging' : '',
                target && drag.to === i ? 'drop-before' : '',
                target && drag.to === rows.length && i === rows.length - 1 ? 'drop-after' : '',
              ].join(' ')}
            >
              <span className="grip" aria-hidden="true" onPointerDown={(e) => startDrag(e, i)}>
                ⠿
              </span>
              <span className="sort-name">
                <strong>{s.lastName}</strong>, {s.firstName}
              </span>
              <input
                className="sort-class"
                placeholder="Klasse"
                aria-label={`Klasse von ${name}`}
                data-row={i}
                value={s.className ?? ''}
                onChange={(e) => edit(s.id, { className: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  list.current?.querySelector<HTMLInputElement>(`input[data-row="${i + 1}"]`)?.focus()
                }}
              />
              <span className="sort-gender" role="group" aria-label={`Geschlecht von ${name}`}>
                {GENDERS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    className={s.gender === g ? 'on' : ''}
                    aria-pressed={s.gender === g}
                    aria-label={GENDER_NAMES[g]}
                    title={GENDER_NAMES[g]}
                    onClick={() => edit(s.id, { gender: s.gender === g ? undefined : g })}
                  >
                    {g}
                  </button>
                ))}
              </span>
              <span className="sort-move">
                <button type="button" disabled={i === 0} aria-label={`${name} nach oben`} onClick={() => move(i, i - 1)}>
                  ↑
                </button>
                <button type="button" disabled={i === rows.length - 1} aria-label={`${name} nach unten`} onClick={() => move(i, i + 2)}>
                  ↓
                </button>
              </span>
            </li>
          )
        })}
      </ul>
    </Dialog>
  )
}
