import { sortStudents } from './calc'

export interface ParsedName {
  lastName: string
  firstName: string
}

/**
 * Liest eine Schülerliste, die aus Excel oder einer CSV-Datei eingefügt wurde (F2).
 * Erkennt: Spalten (Tab, Semikolon), Kopfzeile mit "Vorname"/"Nachname",
 * eine Spalte "Nachname, Vorname" oder "Vorname Nachname".
 */
export function parseStudentList(text: string): ParsedName[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
  if (lines.length === 0) return []

  const sep = lines.some((l) => l.includes('\t')) ? '\t' : lines.some((l) => l.includes(';')) ? ';' : null
  let lastIdx = 0
  let firstIdx = 1
  let start = 0

  if (sep) {
    const head = lines[0].split(sep).map((h) => h.trim().toLowerCase())
    const fi = head.findIndex((h) => h === 'vorname' || h === 'vornamen')
    const li = head.findIndex((h) => h === 'nachname' || h === 'name' || h === 'familienname')
    if (fi >= 0 || li >= 0) {
      start = 1
      if (fi >= 0) firstIdx = fi
      if (li >= 0) lastIdx = li
      if (fi >= 0 && li < 0) lastIdx = fi === 0 ? 1 : 0
      if (li >= 0 && fi < 0) firstIdx = li === 0 ? 1 : 0
    }
  } else if (/^(name|nachname|schüler|schueler)/i.test(lines[0]) && lines[0].split(/\s+/).length <= 3 && !lines[0].includes(',')) {
    start = 1
  }

  const out: ParsedName[] = []
  for (const line of lines.slice(start)) {
    let lastName = ''
    let firstName = ''
    if (sep) {
      const cols = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''))
      if (cols.filter(Boolean).length === 1) {
        ;({ lastName, firstName } = splitSingle(cols.find(Boolean)!))
      } else {
        lastName = cols[lastIdx] ?? ''
        firstName = cols[firstIdx] ?? ''
      }
    } else {
      ;({ lastName, firstName } = splitSingle(line.replace(/^"|"$/g, '')))
    }
    if (lastName || firstName) out.push({ lastName, firstName })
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
