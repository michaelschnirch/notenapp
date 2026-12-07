import { useMemo, useState } from 'react'
import { Dialog } from '../components/Dialog'
import { DEFAULT_KEY, formatGrade } from '../lib/grading'
import { parseStudentList } from '../lib/importStudents'
import { newId, type Category, type Course, type GradingSystem, type Rounding } from '../lib/model'
import { useStore } from '../lib/store'

/** Kurs-Einstellungen: Stammdaten, Gewichtung (F7), Rundung (F10), Notenschlüssel (F5). */
export function CourseSettings({ course, onClose }: { course: Course; onClose: () => void }) {
  const updateCourse = useStore((s) => s.updateCourse)
  const setCategories = useStore((s) => s.setCategories)
  const deleteCourse = useStore((s) => s.deleteCourse)
  const [name, setName] = useState(course.name)
  const [subject, setSubject] = useState(course.subject)
  const [schoolYear, setSchoolYear] = useState(course.schoolYear)
  const [term, setTerm] = useState(course.term)
  const [system, setSystem] = useState<GradingSystem>(course.system)
  const [rounding, setRounding] = useState<Rounding>(course.rounding)
  const [cats, setCats] = useState<Category[]>(course.categories)
  const [key, setKey] = useState<number[]>(course.gradingKey)
  const [showKey, setShowKey] = useState(false)
  const sum = cats.reduce((a, c) => a + (Number(c.weight) || 0), 0)

  const save = () => {
    updateCourse(course.id, { name, subject, schoolYear, term, system, rounding, gradingKey: key })
    if (JSON.stringify(cats) !== JSON.stringify(course.categories)) setCategories(course.id, cats.filter((c) => c.name.trim()))
    onClose()
  }

  return (
    <Dialog
      title="Kurs-Einstellungen"
      wide
      onClose={onClose}
      footer={
        <>
          <button
            className="danger-link"
            onClick={() => {
              deleteCourse(course.id)
              onClose()
            }}
          >
            Kurs löschen
          </button>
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
      <div className="grid2">
        <label>
          Kursname
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Fach
          <input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </label>
        <label>
          Schuljahr
          <input value={schoolYear} onChange={(e) => setSchoolYear(e.target.value)} />
        </label>
        <label>
          Halbjahr
          <select value={term} onChange={(e) => setTerm(Number(e.target.value) as 1 | 2)}>
            <option value={1}>1. Halbjahr</option>
            <option value={2}>2. Halbjahr</option>
          </select>
        </label>
        <label>
          Notensystem
          <select value={system} onChange={(e) => setSystem(e.target.value as GradingSystem)}>
            <option value="punkte">15 Punkte (Oberstufe)</option>
            <option value="noten">Noten 1–6 mit + und −</option>
          </select>
        </label>
        <label>
          Rundung der Zeugnisnote
          <select value={rounding} onChange={(e) => setRounding(e.target.value as Rounding)}>
            <option value="kaufmaennisch">ab ,5 aufrunden</option>
            <option value="abrunden">immer abrunden</option>
            <option value="aufrunden">immer aufrunden</option>
          </select>
        </label>
      </div>

      <section>
        <h3>Gewichtung</h3>
        <p className="hint">Wie viel Prozent jeder Bereich zur Gesamtnote beiträgt. Innerhalb eines Bereichs zählt der Faktor der Leistung.</p>
        {cats.map((c, i) => (
          <div className="cat-row" key={c.id}>
            <input
              aria-label="Bereich"
              value={c.name}
              onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
            />
            <input
              aria-label="Prozent"
              type="number"
              min={0}
              max={100}
              value={c.weight}
              onChange={(e) => setCats(cats.map((x, j) => (j === i ? { ...x, weight: Number(e.target.value) } : x)))}
            />
            <span>%</span>
            {cats.length > 1 && (
              <button className="icon" aria-label="Bereich entfernen" onClick={() => setCats(cats.filter((_, j) => j !== i))}>
                ✕
              </button>
            )}
          </div>
        ))}
        <div className="cat-foot">
          <button className="secondary small" onClick={() => setCats([...cats, { id: newId(), name: 'Neuer Bereich', weight: 0 }])}>
            + Bereich
          </button>
          <span className={sum === 100 ? 'ok' : 'warn'}>Summe: {sum} %{sum !== 100 && ' (wird anteilig umgerechnet)'}</span>
        </div>
      </section>

      <section>
        <h3>
          Notenschlüssel{' '}
          <button className="link" onClick={() => setShowKey(!showKey)}>
            {showKey ? 'ausblenden' : 'anzeigen'}
          </button>
        </h3>
        <p className="hint">Gilt, wenn du in der Tabelle Prozent eintippst, z. B. „73%“.</p>
        {showKey && (
          <>
            <div className="key-grid">
              {Array.from({ length: 16 }, (_, i) => 15 - i).map((p) => (
                <label key={p}>
                  {formatGrade(p, system)} ab
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={key[p]}
                    disabled={p === 0}
                    onChange={(e) => setKey(key.map((v, j) => (j === p ? Number(e.target.value) : v)))}
                  />
                  %
                </label>
              ))}
            </div>
            <button className="link" onClick={() => setKey([...DEFAULT_KEY])}>
              Standard wiederherstellen
            </button>
          </>
        )}
      </section>
    </Dialog>
  )
}

/** Weitere Schüler per Einfügen aus Excel/CSV hinzufügen (F2). */
export function AddStudentsDialog({ course, onClose }: { course: Course; onClose: () => void }) {
  const addStudents = useStore((s) => s.addStudents)
  const [text, setText] = useState('')
  const parsed = useMemo(() => parseStudentList(text), [text])
  return (
    <Dialog
      title="Schüler hinzufügen"
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button className="secondary" onClick={onClose}>
            Abbrechen
          </button>
          <button
            className="primary"
            disabled={!parsed.length}
            onClick={() => {
              addStudents(course.id, parsed)
              onClose()
            }}
          >
            {parsed.length || ''} hinzufügen
          </button>
        </>
      }
    >
      <p className="hint">Aus Excel kopieren und einfügen. Eine Zeile pro Schüler, z. B. „Müller, Anna“ oder zwei Spalten.</p>
      <textarea autoFocus rows={8} value={text} onChange={(e) => setText(e.target.value)} />
      {parsed.length > 0 && (
        <div className="preview">
          {parsed.map((p) => `${p.lastName}, ${p.firstName}`).join(' · ')}
        </div>
      )}
    </Dialog>
  )
}
