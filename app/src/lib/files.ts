import type { AppData } from './model'

/** Datei im Browser speichern („Herunterladen“). */
export function downloadFile(name: string, content: string | Blob, type = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const dateStamp = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Prüft und ergänzt importierte Daten, damit ältere oder fremde Dateien nichts kaputt machen. */
export function normalizeData(x: unknown): AppData | null {
  const d = x as AppData
  if (!d || typeof d !== 'object' || d.version !== 1 || !Array.isArray(d.courses)) return null
  for (const c of d.courses) {
    if (!c.id || !Array.isArray(c.students) || !Array.isArray(c.assessments)) return null
    c.grades ??= {}
    c.overrides ??= {}
    c.studentNotes ??= {}
    c.categories ??= []
  }
  d.settings ??= { colorCoding: true, theme: 'system' }
  return d
}
