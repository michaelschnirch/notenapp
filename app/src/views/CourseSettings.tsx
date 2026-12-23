import { useMemo, useState } from 'react'
import { Dialog } from '../components/Dialog'
import { CategoryEditor, WeightLockNotice } from '../components/CategoryEditor'
import { weightsLocked } from '../lib/calc'
import { defaultKey, formatGrade } from '../lib/grading'
import { nameLabel, parseStudentList } from '../lib/importStudents'
import { type Category, type Course, type GradingSystem, type Rounding } from '../lib/model'
import { nextTerm, useStore } from '../lib/store'

/** Kurs-Einstellungen: Stammdaten, Gewichtung (F7), Rundung (F10), Notenschlüssel (F5), Halbjahreswechsel und Archiv (F3, F22). */
export function CourseSettings({ course, onClose }: { course: Course; onClose: () => void }) {
  const [carry, setCarry] = useState(false)
  if (course.archived) return <ArchivedSettings course={course} onClose={onClose} />
  if (carry) return <CarryOverDialog course={course} onClose={onClose} />
  return <CourseSettingsForm course={course} onClose={onClose} onCarryOver={() => setCarry(true)} />
}

function ArchivedSettings({ course, onClose }: { course: Course; onClose: () => void }) {
  const setArchived = useStore((s) => s.setArchived)
  const deleteCourse = useStore((s) => s.deleteCourse)
  return (
    <Dialog
      title="Archivierter Kurs"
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
            Schließen
          </button>
          <button
            className="primary"
            onClick={() => {
              setArchived(course.id, false)
              onClose()
            }}
          >
            Aus dem Archiv holen
          </button>
        </>
      }
    >
      <p>
        <strong>{course.name}</strong> ({course.schoolYear}, {course.term}. Halbjahr) ist archiviert und nur lesbar. Export und Ausdrucke gehen weiter.
      </p>
    </Dialog>
  )
}

/** Neues Halbjahr bzw. Schuljahr: Kurs mit Schülern, Kategorien und Einstellungen übernehmen, alten Kurs archivieren (F3, F22). */
function CarryOverDialog({ course, onClose }: { course: Course; onClose: () => void }) {
  const copyCourse = useStore((s) => s.copyCourse)
  const next = nextTerm(course.schoolYear, course.term)
  const [name, setName] = useState(course.name)
  const [schoolYear, setSchoolYear] = useState(next.schoolYear)
  const [term, setTerm] = useState<1 | 2>(next.term)
  const [withStudents, setWithStudents] = useState(true)
  const [withAssessments, setWithAssessments] = useState(false)
  const [archive, setArchive] = useState(true)
  return (
    <Dialog
      title="Ins nächste Halbjahr übernehmen"
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button className="secondary" onClick={onClose}>
            Abbrechen
          </button>
          <button
            className="primary"
            disabled={!name.trim()}
            onClick={() => {
              copyCourse(course.id, { name: name.trim(), schoolYear, term, withStudents, withAssessments, archiveSource: archive })
              onClose()
            }}
          >
            Neuen Kurs anlegen
          </button>
        </>
      }
    >
      <p className="hint">
        Legt einen neuen Kurs ohne Noten an. Kategorien, Gewichtung, Notensystem, Rundung und Notenschlüssel werden übernommen, die
        Gewichtung bleibt also über das Schuljahr gleich.
      </p>
      <div className="grid2">
        <label>
          Kursname
          <input value={name} onChange={(e) => setName(e.target.value)} />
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
      </div>
      <label className="check">
        <input type="checkbox" checked={withStudents} onChange={(e) => setWithStudents(e.target.checked)} />
        Schüler übernehmen ({course.students.length})
      </label>
      <label className="check">
        <input type="checkbox" checked={withAssessments} onChange={(e) => setWithAssessments(e.target.checked)} />
        Leistungen als leere Spalten übernehmen (z. B. Klausur 1, Klausur 2)
      </label>
      <label className="check">
        <input type="checkbox" checked={archive} onChange={(e) => setArchive(e.target.checked)} />
        „{course.name}“ ({course.schoolYear}, {course.term}. HJ) danach archivieren (nur noch lesbar)
      </label>
    </Dialog>
  )
}

function CourseSettingsForm({ course, onClose, onCarryOver }: { course: Course; onClose: () => void; onCarryOver: () => void }) {
  const setArchived = useStore((s) => s.setArchived)
  const hasGrades = weightsLocked(course)
  const [unlocked, setUnlocked] = useState(false)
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
          <select
            value={system}
            onChange={(e) => {
              const next = e.target.value as GradingSystem
              setSystem(next)
              if (key.length !== defaultKey(next).length) setKey(defaultKey(next))
            }}
          >
            <option value="punkte">15 Punkte (Oberstufe)</option>
            <option value="noten">Noten 1–6 mit + und −</option>
            <option value="viertel">Noten 1–6 in Viertelnoten (2-, 2-3, 3+)</option>
          </select>
        </label>
        {system === 'viertel' ? (
          <p className="hint">Zeugnisnote: ganze Note, ab ,5 die schlechtere (Schnitt 2,5 ergibt 3).</p>
        ) : (
          <label>
            Rundung der Zeugnisnote
            <select value={rounding} onChange={(e) => setRounding(e.target.value as Rounding)}>
              <option value="kaufmaennisch">ab ,5 aufrunden</option>
              <option value="abrunden">immer abrunden</option>
              <option value="aufrunden">immer aufrunden</option>
            </select>
          </label>
        )}
      </div>

      <section>
        <h3>Kategorien und Gewichtung</h3>
        <p className="hint">Wie viel Prozent jede Kategorie zur Gesamtnote beiträgt. Innerhalb einer Kategorie zählt der Faktor der Leistung.</p>
        {hasGrades && <WeightLockNotice unlocked={unlocked} onUnlock={() => setUnlocked(true)} />}
        <CategoryEditor cats={cats} onChange={setCats} locked={hasGrades && !unlocked} />
      </section>

      <section>
        <h3>Halbjahr abschließen</h3>
        <p className="hint">Neues Halbjahr mit denselben Schülern und Einstellungen beginnen, oder den Kurs ins Archiv legen. Archivierte Kurse bleiben lesbar und exportierbar.</p>
        <div className="profile-actions">
          <button className="secondary" onClick={onCarryOver}>
            Ins nächste Halbjahr übernehmen …
          </button>
          <button
            className="secondary"
            onClick={() => {
              setArchived(course.id, true)
              onClose()
            }}
          >
            Archivieren
          </button>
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
              {Array.from({ length: key.length }, (_, i) => key.length - 1 - i).map((i) => (
                <label key={i}>
                  {formatGrade(system === 'viertel' ? i * 0.75 : i, system)} ab
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={key[i]}
                    disabled={i === 0}
                    onChange={(e) => setKey(key.map((v, j) => (j === i ? Number(e.target.value) : v)))}
                  />
                  %
                </label>
              ))}
            </div>
            <button className="link" onClick={() => setKey(defaultKey(system))}>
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
      <p className="hint">Aus Excel kopieren und einfügen. Eine Zeile pro Schüler, z. B. „Müller, Anna“ oder zwei Spalten. Spalten für Klasse und Geschlecht (w/m/d) werden erkannt.</p>
      <textarea autoFocus rows={8} value={text} onChange={(e) => setText(e.target.value)} />
      {parsed.length > 0 && (
        <div className="preview">
          {parsed.map(nameLabel).join(' · ')}
        </div>
      )}
    </Dialog>
  )
}
