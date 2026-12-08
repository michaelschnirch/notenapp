import { forwardRef, useMemo, useState } from 'react'
import type { Course } from '../lib/model'

export interface SearchHit {
  kind: 'kurs' | 'schueler' | 'leistung'
  courseId: string
  /** Schüler- bzw. Leistungs-ID */
  id?: string
  label: string
  sub: string
}

const norm = (s: string) =>
  s
    .toLocaleLowerCase('de')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

/** Sucht in allen Kursen nach Kurs, Schüler und Leistung (F21). Jedes Wort muss vorkommen. */
export function search(courses: Course[], query: string, limit = 12): SearchHit[] {
  const words = norm(query).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const match = (text: string) => {
    const t = norm(text)
    return words.every((w) => t.includes(w))
  }
  const hits: SearchHit[] = []
  const tag = (c: Course) => `${c.name} · ${c.schoolYear} HJ ${c.term}${c.archived ? ' · Archiv' : ''}`
  for (const c of courses)
    if (match(`${c.name} ${c.subject} ${c.schoolYear}`)) hits.push({ kind: 'kurs', courseId: c.id, label: c.name, sub: `${c.subject} · ${c.schoolYear} HJ ${c.term}` })
  for (const c of courses)
    for (const s of c.students)
      if (match(`${s.firstName} ${s.lastName}`)) hits.push({ kind: 'schueler', courseId: c.id, id: s.id, label: `${s.firstName} ${s.lastName}`, sub: tag(c) })
  for (const c of courses)
    for (const a of c.assessments)
      if (match(`${a.title} ${a.type}`)) hits.push({ kind: 'leistung', courseId: c.id, id: a.id, label: a.title, sub: tag(c) })
  // aktuelle Kurse vor archivierten
  const arch = new Set(courses.filter((c) => c.archived).map((c) => c.id))
  return hits.sort((x, y) => Number(arch.has(x.courseId)) - Number(arch.has(y.courseId))).slice(0, limit)
}

const ICON: Record<SearchHit['kind'], string> = { kurs: '▦', schueler: '👤', leistung: '✎' }

/** Suchfeld mit Trefferliste. Strg+K springt hinein (B3). */
export const GlobalSearch = forwardRef<HTMLInputElement, { courses: Course[]; onPick: (h: SearchHit) => void }>(function GlobalSearch(
  { courses, onPick },
  ref,
) {
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const hits = useMemo(() => search(courses, q), [courses, q])
  const pick = (h: SearchHit) => {
    onPick(h)
    setQ('')
  }
  return (
    <div className="search">
      <input
        ref={ref}
        type="search"
        placeholder="Suchen … (Strg+K)"
        aria-label="Schüler, Kurs oder Leistung suchen"
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => Math.min(a + 1, hits.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (e.key === 'Enter' && hits[active]) {
            e.preventDefault()
            pick(hits[active])
          } else if (e.key === 'Escape') {
            setQ('')
            e.currentTarget.blur()
          }
        }}
      />
      {q.trim() && (
        <ul className="search-hits" role="listbox">
          {hits.length === 0 && <li className="hint">Nichts gefunden.</li>}
          {hits.map((h, i) => (
            <li key={h.kind + h.courseId + (h.id ?? '')} role="option" aria-selected={i === active}>
              <button className={i === active ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(h)}>
                <span aria-hidden="true">{ICON[h.kind]}</span>
                <span>
                  {h.label}
                  <span className="sub">{h.sub}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
})
