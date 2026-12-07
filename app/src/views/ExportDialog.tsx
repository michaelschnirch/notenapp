import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { exportExcel, exportPdf } from '../lib/export'
import type { Course } from '../lib/model'

/** Notenliste exportieren (F19). */
export function ExportDialog({ course, onClose }: { course: Course; onClose: () => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState(false)
  const run = (what: string, fn: () => Promise<void>) => async () => {
    setBusy(what)
    setErr(false)
    try {
      await fn()
    } catch {
      setErr(true)
    }
    setBusy(null)
  }
  return (
    <Dialog title="Notenliste exportieren" onClose={onClose}>
      <p className="hint">
        {course.name}: {course.students.length} Schüler, {course.assessments.length} Leistungen, mit Durchschnitten,
        Zeugnisnoten und Notenspiegel.
      </p>
      <div className="export-choices">
        <button className="big" disabled={!!busy} onClick={run('pdf', () => exportPdf(course))}>
          <span className="big-ico">📄</span> {busy === 'pdf' ? 'Erstelle PDF …' : 'Als PDF (zum Drucken)'}
        </button>
        <button className="big" disabled={!!busy} onClick={run('xlsx', () => exportExcel(course))}>
          <span className="big-ico">📊</span> {busy === 'xlsx' ? 'Erstelle Excel …' : 'Als Excel-Datei'}
        </button>
      </div>
      {err && <p className="error">Der Export hat nicht geklappt. Bitte noch einmal versuchen.</p>}
      <p className="hint">Den Notenspiegel einer einzelnen Klausur druckst du über einen Klick auf ihre Spalte.</p>
    </Dialog>
  )
}
