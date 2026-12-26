import { sortStudents } from './calc'
import type { Gender, Student } from './model'

export type ParsedName = Omit<Student, 'id'>

/** Kurzform für die Vorschau, z. B. „Müller, Anna (10a, w)“ */
export const nameLabel = (p: ParsedName) => {
  const extra = [p.className, p.gender].filter(Boolean).join(', ')
  return `${p.lastName}, ${p.firstName}${extra ? ` (${extra})` : ''}`
}

const CLASS_HEAD = /^(klasse|klassen|kl\.?)$/
const GENDER_HEAD = /^(geschlecht|geschl\.?|gender|[mwd]\/[mwd](\/[mwd])?)$/
/** Klassenbezeichnung mit Buchstaben („10a“, „9 b“) oder Kursstufe („J1“); reine Zahlen sind eher laufende Nummern. */
const CLASS_VALUE = /^(\d{1,2}\s?[./-]?\s?[a-z]\d?|(J|K|Q|E|KS|EF)\s?\d?\d)$/i

export function parseGender(s: string): Gender | undefined {
  const t = s.trim().toLowerCase()
  if (/^(w|weiblich|f|female)$/.test(t)) return 'w'
  if (/^(m|männlich|maennlich|male)$/.test(t)) return 'm'
  if (/^(d|divers)$/.test(t)) return 'd'
  return undefined
}

/**
 * Liest eine Schülerliste, die aus Excel oder einer CSV-Datei eingefügt wurde (F2).
 * Erkennt: Spalten (Tab, Semikolon), Kopfzeile mit "Vorname"/"Nachname",
 * eine Spalte "Nachname, Vorname" oder "Vorname Nachname", dazu Spalten für Klasse und Geschlecht (F23).
 */
export function parseStudentList(text: string): ParsedName[] {
  const lines = text
    .split(/\r?\n/)
    // nur Leerzeichen am Rand entfernen: ein Tab am Anfang ist eine leere Spalte
    .map((l) => l.replace(/^ +|\s+$/g, ''))
    .filter((l) => l.trim().length > 0)
  if (lines.length === 0) return []

  const sep = lines.some((l) => l.trim().includes('\t')) ? '\t' : lines.some((l) => l.includes(';')) ? ';' : null
  if (!sep) {
    const headed = /^(name|nachname|schüler|schueler)/i.test(lines[0].trim()) && lines[0].trim().split(/\s+/).length <= 3 && !lines[0].includes(',')
    return sortStudents(lines.slice(headed ? 1 : 0).map((l) => splitSingle(l.trim().replace(/^"|"$/g, ''))))
  }

  let rows = lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, '')))
  const head = rows[0].map((h) => h.toLowerCase())
  const fi = head.findIndex((h) => h === 'vorname' || h === 'vornamen')
  const li = head.findIndex((h) => h === 'nachname' || h === 'name' || h === 'familienname')
  let ci = -1
  let gi = -1
  if (fi >= 0 || li >= 0) {
    rows = rows.slice(1)
    ci = head.findIndex((h) => CLASS_HEAD.test(h))
    gi = head.findIndex((h) => GENDER_HEAD.test(h))
  } else {
    // ohne Kopfzeile am Inhalt erkennen: alle ausgefüllten Felder einer Spalte müssen passen
    const width = Math.max(...rows.map((r) => r.length))
    const column = (test: (v: string) => boolean) =>
      Array.from({ length: width }, (_, i) => rows.map((r) => r[i]).filter(Boolean)).findIndex((vals) => vals.length > 0 && vals.every(test))
    ci = column((v) => CLASS_VALUE.test(v))
    gi = column((v) => parseGender(v) !== undefined)
  }
  // Namensspalten: laut Kopfzeile, sonst die ersten beiden übrigen Spalten
  const width = Math.max(...rows.map((r) => r.length), head.length)
  const free = Array.from({ length: width }, (_, i) => i).filter((i) => i !== ci && i !== gi && i !== fi && i !== li)
  const lastIdx = li >= 0 ? li : (free.shift() ?? -1)
  const firstIdx = fi >= 0 ? fi : (free.shift() ?? -1)

  const out: ParsedName[] = []
  for (const cols of rows) {
    const last = cols[lastIdx] ?? ''
    const first = cols[firstIdx] ?? ''
    const name = last && first ? { lastName: last, firstName: first } : splitSingle(last || first)
    if (!name.lastName && !name.firstName) continue
    const gender = parseGender(cols[gi] ?? '')
    const className = cols[ci] ?? ''
    out.push({ ...name, ...(gender ? { gender } : {}), ...(className ? { className } : {}) })
  }
  return sortStudents(out)
}

function splitSingle(s: string): ParsedName {
  if (s.includes(',')) {
    const [last, ...rest] = s.split(',')
    return { lastName: last.trim(), firstName: rest.join(',').trim() }
  }
  const parts = s.trim().split(/\s+/)
  if (parts.length === 1) return { lastName: parts[0], firstName: '' }
  return { lastName: parts[parts.length - 1], firstName: parts.slice(0, -1).join(' ') }
}
