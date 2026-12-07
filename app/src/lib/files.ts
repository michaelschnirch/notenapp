import type { AppData } from './model'
import { isApp } from './platform'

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
