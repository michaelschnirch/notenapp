import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { assessmentStats, belowLabel, weightsLocked } from '../lib/calc'
import { exportSpiegelPdf } from '../lib/export'
import { formatAverage } from '../lib/grading'
import { ASSESSMENT_TYPES, newId, type AssessmentType, type Course, type Task } from '../lib/model'
import { todayIso, useStore } from '../lib/store'

const DEFAULT_FACTOR: Record<AssessmentType, number> = {
  Klausur: 2,
  'GFS/Referat': 1,
  Mündlich: 1,
  Test: 1,
  Sonstiges: 1,
}

/** Leistung anlegen oder bearbeiten (F6, F7) mit Notenspiegel (F12). */
export function AssessmentDialog({
  course,
  id,
  onClose,
  onEnterTasks,
}: {
  course: Course
  id: string | null
  onClose: () => void
  /** Öffnet die Eingabe der Aufgabenpunkte (F8) */
  onEnterTasks?: (assessmentId: string) => void
}) {
  const add = useStore((s) => s.addAssessment)
  const update = useStore((s) => s.updateAssessment)
  const remove = useStore((s) => s.removeAssessment)
  const existing = id ? course.assessments.find((a) => a.id === id) : undefined

  const guessCat = (t: AssessmentType) =>
    (t === 'Klausur' || t === 'Test'
      ? course.categories.find((c) => /schrift/i.test(c.name))
      : course.categories.find((c) => /münd|sonst/i.test(c.name))) ?? course.categories[0]

  const [type, setType] = useState<AssessmentType>(existing?.type ?? 'Klausur')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? guessCat('Klausur')?.id ?? '')
  const [date, setDate] = useState(existing?.date ?? todayIso())
  const [factor, setFactor] = useState(existing?.factor ?? 2)
  const setCategories = useStore((s) => s.setCategories)
  const [newCat, setNewCat] = useState<string | null>(null)
  const [newCatWeight, setNewCatWeight] = useState(20)
  const [tasks, setTasks] = useState<Task[]>(existing?.tasks ?? [])
  const [useTasks, setUseTasks] = useState((existing?.tasks?.length ?? 0) > 0)
  const ro = !!course.archived

  const changeType = (t: AssessmentType) => {
    setType(t)
    if (!existing) {
      setFactor(DEFAULT_FACTOR[t])
      setCategoryId(guessCat(t)?.id ?? '')
    }
  }

  const save = () => {
    const n = course.assessments.filter((a) => a.type === type).length + 1
    const cleanTasks = useTasks ? tasks.filter((t) => t.max > 0).map((t, i) => ({ ...t, name: t.name.trim() || `Aufgabe ${i + 1}` })) : []
    const data = { title: title.trim() || `${type} ${n}`, type, categoryId, date, factor: Math.max(0, factor), tasks: cleanTasks.length ? cleanTasks : undefined }
    let aid = existing?.id
    if (existing) update(course.id, existing.id, data)
    else aid = add(course.id, data)
    onClose()
    // Neue Aufgaben angelegt: gleich zur Punkteeingabe
    if (aid && cleanTasks.length && !existing?.tasks?.length) onEnterTasks?.(aid)
  }

  const st = existing ? assessmentStats(course, existing.id) : null
  const max = st ? Math.max(1, ...st.buckets.map((b) => b.count)) : 1

  return (
    <Dialog
      title={existing ? 'Leistung bearbeiten' : 'Neue Leistung'}
      onClose={onClose}
      footer={
        <>
          {existing && !course.archived && (
            <button
              className="danger-link"
              onClick={() => {
                remove(course.id, existing.id)
                onClose()
              }}
            >
              Löschen
            </button>
          )}
          {existing?.tasks?.length && onEnterTasks ? (
            <button
              className="secondary"
              onClick={() => {
                onClose()
                onEnterTasks(existing.id)
              }}
            >
              Aufgabenpunkte {ro ? 'ansehen' : 'eintragen'}
            </button>
          ) : null}
          {existing && (
            <button className="secondary" onClick={() => void exportSpiegelPdf(course, existing.id)}>
              Notenspiegel drucken
            </button>
          )}
          <span className="spacer" />
          <button className="secondary" onClick={onClose}>
            {course.archived ? 'Schließen' : 'Abbrechen'}
          </button>
          {!course.archived && (
            <button className="primary" onClick={save}>
              Speichern
            </button>
          )}
        </>
      }
    >
      <div className="seg" role="radiogroup" aria-label="Art">
        {ASSESSMENT_TYPES.map((t) => (
          <button key={t} role="radio" aria-checked={type === t} className={type === t ? 'on' : ''} onClick={() => changeType(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="grid2">
        <label>
          Titel
          <input autoFocus placeholder={`${type} ${course.assessments.filter((a) => a.type === type).length + (existing ? 0 : 1)}`} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Datum
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label>
          Zählt zu
          <select
            value={categoryId}
            onChange={(e) => {
              if (e.target.value === '__neu') setNewCat('')
              else setCategoryId(e.target.value)
            }}
          >
            {course.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.weight} %)
              </option>
            ))}
            {!weightsLocked(course) && <option value="__neu">+ Neue Kategorie …</option>}
          </select>
          {newCat !== null && (
            <span className="inline-new">
              <input autoFocus placeholder="Name, z. B. Referate" value={newCat} onChange={(e) => setNewCat(e.target.value)} />
              <input
                type="number"
                min={0}
                max={100}
                aria-label="Gewicht in Prozent"
                value={newCatWeight}
                onChange={(e) => setNewCatWeight(Number(e.target.value))}
              />
              %
              <button
                type="button"
                className="primary small"
                disabled={!newCat.trim()}
                onClick={() => {
                  const id = newId()
                  setCategories(course.id, [...course.categories, { id, name: newCat.trim(), weight: Math.max(0, newCatWeight) }])
                  setCategoryId(id)
                  setNewCat(null)
                }}
              >
                Anlegen
              </button>
            </span>
          )}
        </label>
        <label>
          Gewicht (Faktor)
          <input type="number" min={0} step={0.5} value={factor} onChange={(e) => setFactor(Number(e.target.value))} />
        </label>
      </div>

      <section>
        <label className="check">
          <input
            type="checkbox"
            checked={useTasks}
            disabled={ro}
            onChange={(e) => {
              setUseTasks(e.target.checked)
              if (e.target.checked && tasks.length === 0)
                setTasks([1, 2, 3].map((i) => ({ id: newId(), name: `Aufgabe ${i}`, max: 10 })))
            }}
          />
          Mit Aufgabenpunkten (Note wird über den Notenschlüssel berechnet)
        </label>
        {useTasks && (
          <div className="tasks-edit">
            {tasks.map((t, i) => (
              <div key={t.id} className="task-row">
                <input
                  aria-label="Aufgabe"
                  value={t.name}
                  disabled={ro}
                  onChange={(e) => setTasks(tasks.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                />
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  aria-label="Höchstpunktzahl"
                  value={t.max}
                  disabled={ro}
                  onChange={(e) => setTasks(tasks.map((x, j) => (j === i ? { ...x, max: Number(e.target.value) } : x)))}
                />
                <span className="hint">P.</span>
                {!ro && (
                  <button className="link" aria-label="Aufgabe entfernen" onClick={() => setTasks(tasks.filter((_, j) => j !== i))}>
                    ✕
                  </button>
                )}
              </div>
            ))}
            <div className="task-row">
              {!ro && (
                <button className="link" onClick={() => setTasks([...tasks, { id: newId(), name: `Aufgabe ${tasks.length + 1}`, max: 10 }])}>
                  + Aufgabe
                </button>
              )}
              <span className="hint">
                zusammen {tasks.reduce((m, t) => m + Math.max(0, t.max || 0), 0).toLocaleString('de-DE')} Punkte
              </span>
            </div>
          </div>
        )}
      </section>

      {st && (
        <section className="spiegel">
          <h3>Notenspiegel</h3>
          <p>
            Ø <strong>{formatAverage(st.average, course.system)}</strong> · {st.count} von {course.students.length} bewertet
            {st.below5 > 0 && ` · ${st.below5} ${belowLabel(course.system)}`}
          </p>
          <div className="bars" aria-label="Notenspiegel">
            {st.buckets.map(({ label, points: p, count: n }) => (
              <div key={label} className="bar-col" title={`${label}: ${n}`}>
                <span className="bar-n">{n || ''}</span>
                <div className={`bar lvl-${p >= 10 ? 'gut' : p >= 5 ? 'mittel' : 'schwach'}`} style={{ height: `${(n / max) * 100}%` }} />
                <span className="bar-l">{label}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </Dialog>
  )
}
