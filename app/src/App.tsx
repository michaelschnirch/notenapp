import { useEffect, useRef, useState } from 'react'
import { GlobalSearch, type SearchHit } from './components/GlobalSearch'
import { UndoToast } from './components/UndoToast'
import { ErrorBoundary } from './components/ErrorBoundary'
import { createDemoCourse } from './lib/demo'
import { useStore } from './lib/store'
import { weightsLocked } from './lib/calc'
import { AssessmentDialog } from './views/AssessmentDialog'
import { AddStudentsDialog, CourseSettings } from './views/CourseSettings'
import { GradeTable } from './views/GradeTable'
import { NewCourseForm } from './views/NewCourse'
import { NowView } from './views/NowView'
import { LockGate } from './views/Lock'
import { ExportDialog } from './views/ExportDialog'
import { CategoryDialog } from './views/CategoryDialog'
import { SyncBadge, SyncSection } from './views/SyncSection'
import { ImpressionDialog } from './views/ImpressionDialog'
import { SettingsView } from './views/SettingsView'
import { StudentDialog } from './views/StudentDialog'
import { StudentListDialog } from './views/StudentListDialog'
import { TaskEntryDialog } from './views/TaskEntryDialog'

function useIsMobile() {
  const q = '(max-width: 760px)'
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const fn = () => setM(mq.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [])
  return m
}

type Tab = 'jetzt' | 'kurse' | 'einstellungen'

export default function App() {
  return (
    <ErrorBoundary>
      <LockGate>
        <Main />
        <SaveErrorBanner />
      </LockGate>
    </ErrorBoundary>
  )
}

function Main() {
  const loaded = useStore((s) => s.loaded)
  const courses = useStore((s) => s.data.courses)
  const settings = useStore((s) => s.data.settings)
  const updateSettings = useStore((s) => s.updateSettings)
  const mobile = useIsMobile()
  const [tab, setTab] = useState<Tab>('jetzt')
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(false)
  /** Was nach einem Suchtreffer im Kurs geöffnet werden soll */
  const [jump, setJump] = useState<{ kind: 'student' | 'assessment'; id: string; n: number } | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  // Strg/⌘+K bzw. Strg/⌘+F: Suche (B3, F21)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
      const k = e.key.toLowerCase()
      if ((k === 'k' || k === 'f') && searchRef.current) {
        e.preventDefault()
        searchRef.current.focus()
        searchRef.current.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (settings.theme === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', settings.theme)
  }, [settings.theme])

  if (!loaded) return null

  if (courses.length === 0 || creating) {
    return (
      <div className="onboarding">
        <div className="card">
          <h1>{courses.length === 0 ? 'Willkommen! Lege deinen ersten Kurs an.' : 'Neuer Kurs'}</h1>
          <NewCourseForm
            onDone={() => {
              setCreating(false)
              setTab('kurse')
            }}
            onCancel={courses.length ? () => setCreating(false) : undefined}
          />
          {courses.length === 0 && (
            <>
              <p className="hint center">
                Erst mal ausprobieren?{' '}
                <button className="link" onClick={() => createDemoCourse()}>
                  Beispielkurs laden
                </button>
              </p>
              <p className="hint center">
                Schon auf einem anderen Gerät eingerichtet?{' '}
                <button className="link" onClick={() => setJoining(!joining)}>
                  Mit deinem Speicher verbinden
                </button>
              </p>
              {joining && <SyncSection />}
            </>
          )}
        </div>
        <UndoToast />
      </div>
    )
  }

  const current = courses.find((c) => c.id === settings.lastCourseId) ?? courses[0]
  const select = (id: string) => updateSettings({ lastCourseId: id })
  const onSearchPick = (h: SearchHit) => {
    select(h.courseId)
    setTab('kurse')
    setJump(h.kind === 'kurs' || !h.id ? null : { kind: h.kind === 'schueler' ? 'student' : 'assessment', id: h.id, n: Date.now() })
  }

  if (mobile) {
    return (
      <div className="app mobile">
        <main>
          <div className="mobile-sync">
            <SyncBadge onClick={() => setTab('einstellungen')} />
          </div>
          {tab === 'jetzt' && <NowView onOpenTable={() => setTab('kurse')} onNewCourse={() => setCreating(true)} />}
          {tab === 'kurse' && (
            <>
              <div className="course-select-row">
                <select className="course-select" value={current.id} onChange={(e) => select(e.target.value)} aria-label="Kurs">
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} · {c.schoolYear} HJ {c.term}
                      {c.archived ? ' · Archiv' : ''}
                    </option>
                  ))}
                </select>
                <button className="secondary new-course-btn" onClick={() => setCreating(true)}>
                  + Neuer Kurs
                </button>
              </div>
              <CourseView courseId={current.id} onNewCourse={() => setCreating(true)} />
            </>
          )}
          {tab === 'einstellungen' && <SettingsView />}
        </main>
        <nav className="tabbar">
          {(
            [
              ['jetzt', '⚡', 'Jetzt'],
              ['kurse', '▦', 'Noten'],
              ['einstellungen', '⚙', 'Einstellungen'],
            ] as const
          ).map(([t, ico, label]) => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
              <span className="ico">{ico}</span>
              {label}
            </button>
          ))}
        </nav>
        <UndoToast />
      </div>
    )
  }

  // Gruppiert nach Schuljahr und Halbjahr
  const groups = new Map<string, typeof courses>()
  const archived = courses.filter((c) => c.archived)
  for (const c of courses) {
    if (c.archived) continue
    const k = `${c.schoolYear} · ${c.term}. Halbjahr`
    groups.set(k, [...(groups.get(k) ?? []), c])
  }

  return (
    <div className="app desktop">
      <aside className="sidebar">
        <div className="brand">Notenapp</div>
        <GlobalSearch ref={searchRef} courses={courses} onPick={onSearchPick} />
        <nav>
          {[...groups].map(([k, list]) => (
            <div key={k} className="group">
              <div className="group-title">{k}</div>
              {list.map((c) => (
                <button
                  key={c.id}
                  className={tab === 'kurse' && c.id === current.id ? 'nav-item on' : 'nav-item'}
                  onClick={() => {
                    select(c.id)
                    setTab('kurse')
                  }}
                >
                  <span>{c.name}</span>
                  <span className="sub">{c.subject}</span>
                </button>
              ))}
            </div>
          ))}
          {archived.length > 0 && (
            <details className="group archive-group" open={!!current.archived}>
              <summary className="group-title">🗄 Archiv ({archived.length})</summary>
              {archived.map((c) => (
                <button
                  key={c.id}
                  className={tab === 'kurse' && c.id === current.id ? 'nav-item on' : 'nav-item'}
                  onClick={() => {
                    select(c.id)
                    setTab('kurse')
                  }}
                >
                  <span>{c.name}</span>
                  <span className="sub">
                    {c.schoolYear} · HJ {c.term}
                  </span>
                </button>
              ))}
            </details>
          )}
        </nav>
        <SyncBadge onClick={() => setTab('einstellungen')} />
        <button className="secondary" onClick={() => setCreating(true)}>
          + Neuer Kurs
        </button>
        <button className={tab === 'einstellungen' ? 'nav-item on settings' : 'nav-item settings'} onClick={() => setTab('einstellungen')}>
          ⚙ Einstellungen
        </button>
      </aside>
      <main>
        {tab === 'einstellungen' ? <SettingsView /> : <CourseView courseId={current.id} onNewCourse={() => setCreating(true)} jump={jump} onJumpDone={() => setJump(null)} shortcuts />}
      </main>
      <UndoToast />
    </div>
  )
}

type DialogState =
  | { kind: 'assessment'; id: string | null }
  | { kind: 'student'; id: string }
  | { kind: 'settings' }
  | { kind: 'students' }
  | { kind: 'sort' }
  | { kind: 'impressions' }
  | { kind: 'export' }
  | { kind: 'categories'; addNew: boolean }
  | { kind: 'tasks'; id: string }
  | null

function CourseView({
  courseId,
  jump,
  onJumpDone,
  shortcuts,
}: {
  courseId: string
  onNewCourse: () => void
  jump?: { kind: 'student' | 'assessment'; id: string; n: number } | null
  onJumpDone?: () => void
  /** Tastaturkürzel am Computer (B3) */
  shortcuts?: boolean
}) {
  const course = useStore((s) => s.data.courses.find((c) => c.id === courseId))
  const [dialog, setDialog] = useState<DialogState>(null)
  const archived = !!course?.archived

  // Suchtreffer öffnen
  useEffect(() => {
    if (!jump) return
    setDialog(jump.kind === 'student' ? { kind: 'student', id: jump.id } : { kind: 'assessment', id: jump.id })
    onJumpDone?.()
  }, [jump, onJumpDone])

  // Strg/⌘+L neue Leistung, Strg/⌘+E Export (B3)
  useEffect(() => {
    if (!shortcuts) return
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
      const k = e.key.toLowerCase()
      if (k === 'l' && !archived) {
        e.preventDefault()
        setDialog({ kind: 'assessment', id: null })
      } else if (k === 'e') {
        e.preventDefault()
        setDialog({ kind: 'export' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shortcuts, archived])

  if (!course) return null
  const close = () => setDialog(null)
  return (
    <div className="course">
      <header className="course-head">
        <div>
          <h1>{course.name}</h1>
          <p className="hint">
            {course.subject} · {course.schoolYear} · {course.term}. Halbjahr · {course.students.length} Schüler ·{' '}
            <button
              className="link"
              disabled={course.archived}
              onClick={() => setDialog({ kind: 'categories', addNew: false })}
              title="Kategorien und Gewichtung ändern"
            >
              {weightsLocked(course) && '🔒 '}
              {course.categories.map((c) => `${c.name} ${c.weight} %`).join(' · ')}
            </button>
          </p>
        </div>
        <div className="toolbar">
          {!course.archived && (
            <>
              <button className="primary" onClick={() => setDialog({ kind: 'assessment', id: null })} title="Neue Leistung (Strg+L)">
                + Leistung
              </button>
              {!weightsLocked(course) && (
                <button className="secondary" onClick={() => setDialog({ kind: 'categories', addNew: true })}>
                  + Kategorie
                </button>
              )}
              <button className="secondary" onClick={() => setDialog({ kind: 'students' })}>
                + Schüler
              </button>
              {course.students.length > 0 && (
                <button className="secondary" onClick={() => setDialog({ kind: 'impressions' })} title="Mündlichen Eindruck festhalten (zählt nicht in die Note)">
                  ± Eindruck
                </button>
              )}
            </>
          )}
          <button className="secondary" onClick={() => setDialog({ kind: 'settings' })} aria-label="Kurs-Einstellungen">
            ⚙ Kurs
          </button>
          <button className="secondary" onClick={() => setDialog({ kind: 'export' })} title="Exportieren (Strg+E)">
            ⤓ Export
          </button>
        </div>
      </header>
      {course.archived && (
        <div className="archived-banner" role="status">
          🗄 Archiviert: nur lesbar.{' '}
          <button className="link" onClick={() => setDialog({ kind: 'settings' })}>
            Aus dem Archiv holen …
          </button>
        </div>
      )}
      {course.assessments.length === 0 && course.students.length > 0 && !course.archived && (
        <div className="empty">
          <strong>Noch keine Leistungen.</strong> Lege eine Klausur, einen Test oder eine mündliche Note an.{' '}
          <button className="primary small" onClick={() => setDialog({ kind: 'assessment', id: null })}>
            + Erste Leistung
          </button>
        </div>
      )}
      <GradeTable
        course={course}
        onEditAssessment={(id) => setDialog({ kind: 'assessment', id })}
        onOpenStudent={(id) => setDialog({ kind: 'student', id })}
        onNewAssessment={() => setDialog({ kind: 'assessment', id: null })}
        onEditCategories={() => !course.archived && setDialog({ kind: 'categories', addNew: false })}
        onEnterTasks={(id) => setDialog({ kind: 'tasks', id })}
        onSortStudents={() => setDialog({ kind: 'sort' })}
        onImpressions={() => setDialog({ kind: 'impressions' })}
      />
      {dialog?.kind === 'sort' && <StudentListDialog course={course} onClose={close} />}
      {dialog?.kind === 'impressions' && <ImpressionDialog course={course} onClose={close} />}
      {dialog?.kind === 'assessment' && (
        <AssessmentDialog course={course} id={dialog.id} onClose={close} onEnterTasks={(id) => setDialog({ kind: 'tasks', id })} />
      )}
      {dialog?.kind === 'tasks' && <TaskEntryDialog course={course} id={dialog.id} onClose={close} />}
      {dialog?.kind === 'student' && <StudentDialog course={course} id={dialog.id} onClose={close} />}
      {dialog?.kind === 'settings' && <CourseSettings course={course} onClose={close} />}
      {dialog?.kind === 'categories' && <CategoryDialog course={course} addNew={dialog.addNew} onClose={close} />}
      {dialog?.kind === 'export' && <ExportDialog course={course} onClose={close} />}
      {dialog?.kind === 'students' && <AddStudentsDialog course={course} onClose={close} />}
    </div>
  )
}

function SaveErrorBanner() {
  const err = useStore((s) => s.saveError)
  if (!err) return null
  return (
    <div className="save-error" role="alert">
      {err}
    </div>
  )
}
