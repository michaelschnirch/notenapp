import { useMemo, useState } from 'react'
import { nameLabel, parseStudentList } from '../lib/importStudents'
import { currentSchoolYear, useStore } from '../lib/store'
import { newId, type Category, type GradingSystem } from '../lib/model'
import { CategoryEditor } from '../components/CategoryEditor'

/**
 * Einen Kurs in einem Schritt anlegen (F1, F2, B14):
 * Name, Fach, Schuljahr/Halbjahr und die Schülerliste aus Excel einfügen.
 */
export function NewCourseForm({ onDone, onCancel }: { onDone: (id: string) => void; onCancel?: () => void }) {
  const addCourse = useStore((s) => s.addCourse)
  const courses = useStore((s) => s.data.courses)
  const [tplId, setTplId] = useState('')
  const [catMap, setCatMap] = useState<Map<string, string>>(new Map())
  const [withAssessments, setWithAssessments] = useState(true)
  const tpl = courses.find((c) => c.id === tplId)
  const now = currentSchoolYear()
  const [name, setName] = useState('')
  const [subject, setSubject] = useState('')
  const [schoolYear, setSchoolYear] = useState(now.schoolYear)
  const [term, setTerm] = useState<1 | 2>(now.term)
  const [system, setSystem] = useState<GradingSystem>('punkte')
  const [list, setList] = useState('')
  const [cats, setCats] = useState<Category[]>(() => [
    { id: newId(), name: 'Schriftlich', weight: 50 },
    { id: newId(), name: 'Mündlich', weight: 50 },
  ])
  const parsed = useMemo(() => parseStudentList(list), [list])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const categories = cats.filter((c) => c.name.trim())
    const extra = tpl
      ? {
          rounding: tpl.rounding,
          gradingKey: [...tpl.gradingKey],
          assessments: withAssessments
            ? tpl.assessments
                .filter((a) => !/^Mündl\. \d/.test(a.title))
                .map((a) => {
                  const cid = catMap.get(a.categoryId)
                  return { ...a, id: newId(), date: '', categoryId: categories.some((c) => c.id === cid) ? cid! : (categories[0]?.id ?? '') }
                })
            : [],
        }
      : {}
    onDone(addCourse({ name: name.trim(), subject: subject.trim(), schoolYear, term, system, categories, ...extra }, parsed))
  }

  /** Vorlage (F3): Fach, Notensystem, Kategorien und Leistungsspalten aus einem bestehenden Kurs. */
  const pickTemplate = (id: string) => {
    setTplId(id)
    const t = courses.find((c) => c.id === id)
    if (!t) return
    const m = new Map(t.categories.map((c) => [c.id, newId()]))
    setCatMap(m)
    setSubject(t.subject)
    setSystem(t.system)
    setCats(t.categories.map((c) => ({ ...c, id: m.get(c.id)! })))
  }

  return (
    <form className="new-course" onSubmit={submit}>
      {courses.length > 0 && (
        <label>
          Vorlage <span className="hint">übernimmt Fach, Notensystem, Gewichtung und Notenschlüssel</span>
          <select value={tplId} onChange={(e) => pickTemplate(e.target.value)}>
            <option value="">Ohne Vorlage</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.schoolYear} HJ {c.term}
              </option>
            ))}
          </select>
        </label>
      )}
      {tpl && tpl.assessments.length > 0 && (
        <label className="check">
          <input type="checkbox" checked={withAssessments} onChange={(e) => setWithAssessments(e.target.checked)} />
          Leistungen als leere Spalten übernehmen
        </label>
      )}
      <div className="grid2">
        <label>
          Kursname
          <input autoFocus required placeholder="z. B. M1 J1" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Fach
          <input placeholder="z. B. Mathematik" value={subject} onChange={(e) => setSubject(e.target.value)} />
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
            <option value="viertel">Noten 1–6 in Viertelnoten (2-, 2-3, 3+)</option>
          </select>
        </label>
      </div>
      <div className="newcourse-cats">
        <div className="label-like">Kategorien und Gewichtung</div>
        <CategoryEditor cats={cats} onChange={setCats} />
      </div>
      <label>
        Schülerliste <span className="hint">aus Excel kopieren und hier einfügen (Strg+V). Eine Zeile pro Schüler, gern auch mit Spalten für Klasse und Geschlecht (w/m/d).</span>
        <textarea
          rows={6}
          placeholder={'Müller, Anna\nSchmidt, Ben\n… oder zwei Spalten Nachname | Vorname'}
          value={list}
          onChange={(e) => setList(e.target.value)}
        />
      </label>
      {parsed.length > 0 && (
        <div className="preview">
          <strong>{parsed.length} Schüler erkannt</strong> (alphabetisch):{' '}
          {parsed.slice(0, 8).map(nameLabel).join(' · ')}
          {parsed.length > 8 && ' …'}
        </div>
      )}
      <div className="actions">
        {onCancel && (
          <button type="button" className="secondary" onClick={onCancel}>
            Abbrechen
          </button>
        )}
        <button type="submit" className="primary">
          Kurs anlegen
        </button>
      </div>
    </form>
  )
}
