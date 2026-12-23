import { GENDERS, STUDENT_SORTS, type AppData } from './model'
import { isApp } from './platform'
import { defaultKey } from './grading'

/** Datei speichern: in der App mit „Speichern unter“, im Browser als Download. */
export async function downloadFile(name: string, content: string | Blob, type = 'application/json') {
  if (isApp()) {
    try {
      const { save } = await import('@tauri-apps/plugin-dialog')
      const { writeFile } = await import('@tauri-apps/plugin-fs')
      const ext = name.split('.').pop() ?? ''
      const path = await save({ defaultPath: name, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] })
      if (!path) return
      const bytes = content instanceof Blob ? new Uint8Array(await content.arrayBuffer()) : new TextEncoder().encode(content)
      await writeFile(path, bytes)
      return
    } catch {
      // z. B. auf dem iPhone ohne Speichern-Dialog: weiter mit dem normalen Download
    }
  }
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

/** Prüft und bereinigt importierte Daten, damit ältere oder fremde Dateien nichts kaputt machen. */
export function normalizeData(x: unknown): AppData | null {
  const d = x as AppData
  if (!d || typeof d !== 'object' || d.version !== 1 || !Array.isArray(d.courses)) return null
  const str = (v: unknown) => (typeof v === 'string' ? v : '')
  for (const c of d.courses) {
    if (!c || typeof c.id !== 'string' || !Array.isArray(c.students) || !Array.isArray(c.assessments)) return null
    c.name = str(c.name) || 'Kurs'
    c.subject = str(c.subject)
    c.schoolYear = str(c.schoolYear)
    c.term = c.term === 2 ? 2 : 1
    c.system = c.system === 'noten' || c.system === 'viertel' ? c.system : 'punkte'
    c.rounding = (['kaufmaennisch', 'abrunden', 'aufrunden'] as const).includes(c.rounding) ? c.rounding : 'kaufmaennisch'
    c.categories = Array.isArray(c.categories)
      ? c.categories.filter((k) => k && typeof k.id === 'string').map((k) => ({ ...k, name: str(k.name), weight: Math.max(0, Number(k.weight) || 0) }))
      : []
    c.students = c.students.filter((s) => s && typeof s.id === 'string').map((s) => ({
      id: s.id,
      lastName: str(s.lastName),
      firstName: str(s.firstName),
      ...(s.gender && GENDERS.includes(s.gender) ? { gender: s.gender } : {}),
      ...(str(s.className) ? { className: str(s.className) } : {}),
    }))
    if (!c.studentSort || !STUDENT_SORTS.includes(c.studentSort)) delete c.studentSort
    if (Array.isArray(c.studentOrder)) c.studentOrder = c.studentOrder.filter((x) => typeof x === 'string')
    else delete c.studentOrder
    c.assessments = c.assessments
      .filter((a) => a && typeof a.id === 'string')
      .map((a) => ({ ...a, title: str(a.title) || 'Leistung', date: str(a.date), factor: Math.max(0, Number(a.factor) || 0) }))
    c.grades = c.grades && typeof c.grades === 'object' ? c.grades : {}
    for (const col of Object.values(c.grades))
      for (const [sid, g] of Object.entries(col ?? {})) {
        const p = g?.points
        if (p !== null && !(Number.isInteger(p * 4) && p >= 0 && p <= 15)) delete col[sid] // ganze, halbe und Viertelnoten-Punkte (0,75er)
      }
    c.overrides = c.overrides && typeof c.overrides === 'object' ? c.overrides : {}
    for (const [sid, o] of Object.entries(c.overrides))
      if (!o || !Number.isInteger(o.points) || o.points < 0 || o.points > 15) delete c.overrides[sid]
    c.studentNotes = c.studentNotes && typeof c.studentNotes === 'object' ? c.studentNotes : {}
    c.events = c.events && typeof c.events === 'object' ? c.events : {}
    for (const [sid, list] of Object.entries(c.events))
      c.events[sid] = Array.isArray(list)
        ? list.filter((e) => e && typeof e.id === 'string' && ['fehlt-e', 'fehlt-u', 'hausaufgabe'].includes(e.kind))
        : []
    if (c.impressions && typeof c.impressions === 'object') {
      for (const [sid, list] of Object.entries(c.impressions))
        c.impressions[sid] = Array.isArray(list)
          ? list.filter((i) => i && typeof i.id === 'string' && typeof i.date === 'string' && [-2, -1, 0, 1, 2].includes(i.value))
          : []
    } else delete c.impressions
    c.archived = c.archived === true
    if (!Array.isArray(c.gradingKey) || c.gradingKey.length !== (c.system === 'viertel' ? 21 : 16)) c.gradingKey = defaultKey(c.system)
    c.createdAt = Number(c.createdAt) || Date.now()
    c.updatedAt = Number(c.updatedAt) || c.createdAt
  }
  d.settings = Object.assign({ colorCoding: true, theme: 'system' }, d.settings ?? {})
  return d
}
