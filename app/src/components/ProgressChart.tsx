import { formatGrade } from '../lib/grading'
import type { Course } from '../lib/model'
import { studentSeries } from '../lib/calc'

/** Leistungsverlauf eines Schülers als kleines Liniendiagramm (F13, B12). */
export function ProgressChart({ course, studentId }: { course: Course; studentId: string }) {
  const pts = studentSeries(course, studentId)
  if (pts.length < 2) return <p className="hint">Der Verlauf erscheint ab zwei Noten.</p>
  const W = 320
  const H = 120
  const pad = { l: 26, r: 8, t: 8, b: 18 }
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (pts.length - 1)
  const y = (p: number) => pad.t + ((15 - p) * (H - pad.t - pad.b)) / 15
  const line = pts.map((p, i) => `${x(i)},${y(p.points)}`).join(' ')
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Leistungsverlauf">
      {[0, 5, 10, 15].map((p) => (
        <g key={p}>
          <line x1={pad.l} x2={W - pad.r} y1={y(p)} y2={y(p)} className="chart-grid" />
          <text x={pad.l - 4} y={y(p) + 3} className="chart-label" textAnchor="end">
            {formatGrade(p, course.system)}
          </text>
        </g>
      ))}
      <polyline points={line} className="chart-line" />
      {pts.map((p, i) => (
        <circle key={p.assessmentId} cx={x(i)} cy={y(p.points)} r={3.5} className={`chart-dot lvl-${p.points >= 10 ? 'gut' : p.points >= 5 ? 'mittel' : 'schwach'}`}>
          <title>
            {p.title} ({p.date.split('-').reverse().join('.')}): {formatGrade(p.points, course.system)}
          </title>
        </circle>
      ))}
    </svg>
  )
}
