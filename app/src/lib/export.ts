// Export der Notenliste als PDF und Excel, Notenspiegel als PDF (F19).
// Die großen Bibliotheken werden erst beim Klick geladen, damit die App schnell startet.
import { assessmentStats, belowLabel, categoryAverage, eventCounts, finalGrade, studentSeries, totalAverage } from './calc'
import { dateStamp, downloadFile } from './files'
import { averageValue, formatAverage, formatGrade } from './grading'
import { EVENT_LABELS, type Course, type EventKind } from './model'

const deDate = (iso: string) => iso.split('-').reverse().join('.')
const safe = (s: string) => s.replace(/[^\p{L}\p{N}_-]+/gu, '_')
const fileBase = (c: Course) => `${safe(c.name)}_${safe(c.schoolYear)}_HJ${c.term}`

export interface ExportTable {
  head: string[]
  rows: (string | number | null)[][]
  /** Anzahl der Spalten vor den Leistungen (Nr., Name, Vorname) */
  lead: number
}

/** Notenliste als Tabelle. Mit numeric=true bleiben Punkte Zahlen (für Excel). */
export function buildGradeTable(course: Course, numeric = false): ExportTable {
  const sys = course.system
  const avg = (v: number | null) =>
    v === null ? null : numeric ? averageValue(v, sys, course.rounding) : formatAverage(v, sys, course.rounding)
  const grade = (p: number | null | undefined) =>
    p === null || p === undefined ? null : numeric && sys === 'punkte' ? p : formatGrade(p, sys)
  const head = [
    'Nr.',
    'Name',
    'Vorname',
    ...course.assessments.map((a) => `${a.title} (${a.date ? deDate(a.date) + ', ' : ''}×${a.factor})`),
    ...course.categories.map((c) => `Ø ${c.name} (${c.weight} %)`),
    'Ø Gesamt',
    'Zeugnis',
    'Begründung',
  ]
  const rows = course.students.map((s, i) => {
    const fg = finalGrade(course, s.id)
    return [
      i + 1,
      s.lastName,
      s.firstName,
      ...course.assessments.map((a) => grade(course.grades[a.id]?.[s.id]?.points)),
      ...course.categories.map((c) => avg(categoryAverage(course, s.id, c.id))),
      avg(totalAverage(course, s.id)),
      grade(fg.final),
      fg.overridden ? (fg.reason ?? '') : '',
    ]
  })
  return { head, rows, lead: 3 }
}

const title = (c: Course) => `${c.name}${c.subject ? ' · ' + c.subject : ''}`
const subtitle = (c: Course) =>
  `Schuljahr ${c.schoolYear}, ${c.term}. Halbjahr · ${c.students.length} Schüler · Gewichtung: ${c.categories
    .map((k) => `${k.name} ${k.weight} %`)
    .join(', ')} · ${c.system === 'punkte' ? 'Punkte 0–15' : 'Noten 1–6'} · Stand ${new Date().toLocaleDateString('de-DE')}`

/** PDF der Notenliste (Querformat), dazu eine Seite mit dem Notenspiegel aller Leistungen. */
export async function exportPdf(course: Course) {
  const doc = await makePdf(course)
  downloadFile(`Notenliste_${fileBase(course)}_${dateStamp()}.pdf`, doc.output('blob'))
}

export async function makePdf(course: Course) {
  const { jsPDF } = await import('jspdf')
  const { autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const t = buildGradeTable(course)
  const hasReasons = t.rows.some((r) => r[r.length - 1])
  const head = hasReasons ? t.head : t.head.slice(0, -1)
  const body = t.rows.map((r) => (hasReasons ? r : r.slice(0, -1)).map((v) => (v === null ? '' : String(v))))

  doc.setFontSize(15)
  doc.text(title(course), 14, 15)
  doc.setFontSize(9)
  doc.setTextColor(100)
  doc.text(subtitle(course), 14, 21)
  const firstSum = t.lead + course.assessments.length
  autoTable(doc, {
    head: [head],
    body,
    startY: 26,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.5, halign: 'center', valign: 'middle' },
    headStyles: { fillColor: [47, 93, 138], textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 9 }, 1: { halign: 'left', fontStyle: 'bold' }, 2: { halign: 'left' } },
    didParseCell: (d) => {
      if (d.section === 'body' && d.column.index >= firstSum) d.cell.styles.fillColor = [240, 242, 245]
      if (d.section === 'body' && d.column.index === firstSum + course.categories.length + 1) d.cell.styles.fontStyle = 'bold'
      if (hasReasons && d.column.index === head.length - 1) d.cell.styles.halign = 'left'
    },
    didDrawPage: () => footer(doc),
  })

  if (course.assessments.length) {
    doc.addPage()
    doc.setFontSize(13)
    doc.setTextColor(0)
    doc.text(`Notenspiegel · ${title(course)}`, 14, 15)
    const heads = spiegelHeads(course)
    autoTable(doc, {
      head: [['Leistung', 'Datum', 'bewertet', 'Ø', belowLabel(course.system, true), ...heads]],
      body: course.assessments.map((a) => {
        const st = assessmentStats(course, a.id)
        const b = [...st.buckets].reverse()
        return [a.title, deDate(a.date), String(st.count), formatAverage(st.average, course.system), String(st.below5), ...b.map((x) => (x.count ? String(x.count) : ''))]
      }),
      startY: 21,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.5, halign: 'center' },
      headStyles: { fillColor: [47, 93, 138], textColor: 255 },
      columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
      didDrawPage: () => footer(doc),
    })
  }
  return doc
}

/** Spaltenköpfe des Notenspiegels, beste Stufe zuerst. */
function spiegelHeads(course: Course): string[] {
  return assessmentStats(course, '')
    .buckets.map((b) => b.label)
    .reverse()
}

function footer(doc: import('jspdf').jsPDF) {
  const h = doc.internal.pageSize.getHeight()
  const w = doc.internal.pageSize.getWidth()
  doc.setFontSize(7)
  doc.setTextColor(140)
  doc.text('Erstellt mit der Notenapp · vertraulich', 14, h - 7)
  doc.text(`Seite ${doc.getCurrentPageInfo().pageNumber}`, w - 14, h - 7, { align: 'right' })
}

/** Notenspiegel einer einzelnen Leistung als PDF zum Drucken (Hochformat, mit Balken). */
export async function exportSpiegelPdf(course: Course, assessmentId: string) {
  const a = course.assessments.find((x) => x.id === assessmentId)
  if (!a) return
  const { jsPDF } = await import('jspdf')
  const { autoTable } = await import('jspdf-autotable')
  const st = assessmentStats(course, a.id)
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  doc.setFontSize(16)
  doc.text(`Notenspiegel: ${a.title}`, 20, 22)
  doc.setFontSize(10)
  doc.setTextColor(90)
  doc.text(`${title(course)} · ${a.type} vom ${deDate(a.date)}`, 20, 29)
  doc.setTextColor(0)
  doc.setFontSize(11)
  doc.text(
    `Durchschnitt: ${formatAverage(st.average, course.system)}   ·   bewertet: ${st.count}   ·   ${belowLabel(course.system)}: ${st.below5}`,
    20,
    39,
  )

  // Balken von der besten zur schlechtesten Stufe
  const bk = [...st.buckets].reverse()
  const x0 = 20
  const base = 110
  const maxH = 55
  const bw = bk.length > 6 ? 10.6 : 20
  const max = Math.max(1, ...bk.map((b) => b.count))
  for (let i = 0; i < bk.length; i++) {
    const p = bk[i].points
    const n = bk[i].count
    const h = (n / max) * maxH
    const x = x0 + i * bw
    const c = p >= 10 ? [11, 94, 71] : p >= 5 ? [176, 125, 20] : [180, 60, 20]
    doc.setFillColor(c[0], c[1], c[2])
    if (n) doc.rect(x + 1, base - h, bw - 2, h, 'F')
    doc.setFontSize(9)
    doc.setTextColor(0)
    if (n) doc.text(String(n), x + bw / 2, base - h - 1.5, { align: 'center' })
    doc.setTextColor(90)
    doc.text(bk[i].label, x + bw / 2, base + 5, { align: 'center' })
  }
  doc.setDrawColor(180)
  doc.line(x0, base, x0 + bk.length * bw, base)

  autoTable(doc, {
    head: [bk.map((b) => b.label)],
    body: [bk.map((b) => String(b.count))],
    startY: base + 12,
    theme: 'grid',
    styles: { fontSize: 9, halign: 'center', cellWidth: bw },
    headStyles: { fillColor: [47, 93, 138], textColor: 255 },
    margin: { left: x0 },
  })
  downloadFile(`Notenspiegel_${safe(a.title)}_${fileBase(course)}.pdf`, doc.output('blob'))
}

/** Excel-Datei mit Notenliste und Notenspiegel. */
export async function exportExcel(course: Course) {
  const buf = await makeExcel(course)
  downloadFile(
    `Notenliste_${fileBase(course)}_${dateStamp()}.xlsx`,
    new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
  )
}

export async function makeExcel(course: Course): Promise<ArrayBuffer> {
  const ExcelJS = (await import('exceljs')).default
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Notenapp'
  const ws = wb.addWorksheet('Notenliste', { views: [{ state: 'frozen', xSplit: 3, ySplit: 3 }] })
  const t = buildGradeTable(course, true)
  ws.addRow([title(course)]).font = { bold: true, size: 14 }
  ws.addRow([subtitle(course)]).font = { color: { argb: 'FF667085' }, size: 9 }
  const hr = ws.addRow(t.head)
  hr.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  hr.alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' }
  hr.height = 42
  hr.eachCell((c) => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2F5D8A' } }))
  for (const r of t.rows) ws.addRow(r)
  ws.columns.forEach((col, i) => {
    col.width = i === 0 ? 5 : i < 3 ? 16 : i === t.head.length - 1 ? 30 : 12
    if (i >= 3 && i < t.head.length - 1) col.alignment = { horizontal: 'center' }
  })
  const avgStart = t.lead + course.assessments.length + 1
  // Durchschnitte mit zwei Nachkommastellen (Spalten sind 1-basiert, die Zeugnisspalte bleibt ganzzahlig)
  const zeugnisCol = t.head.length - 1
  for (let r = 4; r < 4 + t.rows.length; r++)
    for (let c = avgStart; c < zeugnisCol; c++) {
      const cell = ws.getCell(r, c)
      if (typeof cell.value === 'number') cell.numFmt = '0.00'
    }

  const sp = wb.addWorksheet('Notenspiegel')
  const h2 = sp.addRow(['Leistung', 'Art', 'Datum', 'Faktor', 'bewertet', 'Durchschnitt', belowLabel(course.system, true), ...spiegelHeads(course)])
  h2.font = { bold: true }
  for (const a of course.assessments) {
    const st = assessmentStats(course, a.id)
    sp.addRow([
      a.title,
      a.type,
      deDate(a.date),
      a.factor,
      st.count,
      st.average === null ? null : averageValue(st.average, course.system),
      st.below5,
      ...[...st.buckets].reverse().map((b) => b.count),
    ])
  }
  sp.getColumn(1).width = 22
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer
}

/**
 * Schülerübersicht als PDF fürs Elterngespräch (F20): Noten, Durchschnitte, Verlauf, Fehlzeiten.
 * Private Notizen der Lehrkraft stehen bewusst nicht darin.
 */
export async function makeStudentPdf(course: Course, studentId: string) {
  const s = course.students.find((x) => x.id === studentId)
  if (!s) return null
  const { jsPDF } = await import('jspdf')
  const { autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const sys = course.system
  doc.setFontSize(16)
  doc.text(`${s.firstName} ${s.lastName}`, 20, 22)
  doc.setFontSize(10)
  doc.setTextColor(90)
  doc.text(`${title(course)} · Schuljahr ${course.schoolYear}, ${course.term}. Halbjahr · Stand ${new Date().toLocaleDateString('de-DE')}`, 20, 29)
  doc.setTextColor(0)

  const rows = course.assessments
    .map((a) => ({ a, p: course.grades[a.id]?.[studentId]?.points }))
    .sort((x, y) => x.a.date.localeCompare(y.a.date))
    .map(({ a, p }) => [a.title, a.type, deDate(a.date), course.categories.find((c) => c.id === a.categoryId)?.name ?? '', `×${a.factor}`, p == null ? '–' : formatGrade(p, sys)])
  autoTable(doc, {
    head: [['Leistung', 'Art', 'Datum', 'Bereich', 'Gewicht', sys === 'punkte' ? 'Punkte' : 'Note']],
    body: rows,
    startY: 36,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 1.8 },
    headStyles: { fillColor: [47, 93, 138], textColor: 255 },
    columnStyles: { 4: { halign: 'center' }, 5: { halign: 'center', fontStyle: 'bold' } },
    margin: { left: 20, right: 20 },
  })
  const fg = finalGrade(course, studentId)
  const counts = eventCounts(course, studentId)
  let y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
  autoTable(doc, {
    body: [
      ...course.categories.map((c) => [`Ø ${c.name} (${c.weight} %)`, formatAverage(categoryAverage(course, studentId, c.id), sys, course.rounding)]),
      ['Ø Gesamt', formatAverage(totalAverage(course, studentId), sys, course.rounding)],
      [fg.overridden ? 'Zeugnisnote' : 'Vorschlag Zeugnisnote', fg.final === null ? '–' : formatGrade(fg.final, sys)],
      ...(Object.keys(EVENT_LABELS) as EventKind[]).map((k) => [EVENT_LABELS[k], String(counts[k])]),
    ],
    startY: y,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 1.4 },
    columnStyles: { 0: { cellWidth: 70 }, 1: { halign: 'right', cellWidth: 25, fontStyle: 'bold' } },
    margin: { left: 20 },
  })
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10

  // Leistungsverlauf als Liniendiagramm
  const series = studentSeries(course, studentId)
  if (series.length >= 2) {
    if (y > 200) {
      doc.addPage()
      y = 22
    }
    doc.setFontSize(11)
    doc.text('Leistungsverlauf', 20, y)
    const x0 = 32
    const w = 150
    const h = 50
    const top = y + 5
    const px = (i: number) => x0 + (i * w) / (series.length - 1)
    const py = (p: number) => top + ((15 - p) * h) / 15
    doc.setDrawColor(220)
    doc.setFontSize(8)
    doc.setTextColor(110)
    for (const p of [0, 5, 10, 15]) {
      doc.line(x0, py(p), x0 + w, py(p))
      doc.text(formatGrade(p, sys), x0 - 3, py(p) + 1, { align: 'right' })
    }
    doc.setDrawColor(47, 93, 138)
    doc.setLineWidth(0.6)
    for (let i = 1; i < series.length; i++) doc.line(px(i - 1), py(series[i - 1].points), px(i), py(series[i].points))
    doc.setFillColor(47, 93, 138)
    series.forEach((p, i) => {
      doc.circle(px(i), py(p.points), 1.1, 'F')
      doc.text(deDate(p.date).slice(0, 6), px(i), top + h + 5, { align: 'center' })
    })
    doc.setLineWidth(0.2)
    doc.setTextColor(0)
  }
  footer(doc)
  return doc
}

export async function exportStudentPdf(course: Course, studentId: string) {
  const doc = await makeStudentPdf(course, studentId)
  const s = course.students.find((x) => x.id === studentId)
  if (!doc || !s) return
  downloadFile(`Schueleruebersicht_${safe(s.lastName)}_${safe(s.firstName)}_${fileBase(course)}.pdf`, doc.output('blob'))
}
