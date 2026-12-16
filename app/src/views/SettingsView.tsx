import { useEffect, useRef, useState } from 'react'
import { dateStamp, downloadFile, normalizeData } from '../lib/files'
import { GRADE_INPUT_LABELS, type GradeInputMode } from '../lib/keypad'
import { flushSave, useStore } from '../lib/store'
import {
  changePin,
  listBackups,
  makeBackupFile,
  openBackupFile,
  readBackup,
  type BackupEntry,
  type BackupFile,
} from '../lib/storage'
import { lockNow } from './Lock'
import { biometryEnabled, biometryKind, disableBiometry, enableBiometry, type BioKind } from '../lib/biometry'
import { unlock } from '../lib/storage'
import { SyncSection } from './SyncSection'

/** App-Einstellungen: Darstellung (B10, B11), Sicherheit (T3), Sicherungen (T7), Datenexport (T8). */
export function SettingsView() {
  const settings = useStore((s) => s.data.settings)
  const update = useStore((s) => s.updateSettings)
  return (
    <div className="settings-view">
      <h1>Einstellungen</h1>
      <SyncSection />
      <section className="card">
        <h3>Darstellung</h3>
        <label>
          Farbschema
          <select value={settings.theme} onChange={(e) => update({ theme: e.target.value as typeof settings.theme })}>
            <option value="system">wie das Gerät</option>
            <option value="hell">hell</option>
            <option value="dunkel">dunkel</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={settings.colorCoding} onChange={(e) => update({ colorCoding: e.target.checked })} />
          Noten farbig markieren (ab 10 Punkten grün, 5–9 gelb, unter 5 rot)
        </label>
        <label>
          Noteneingabe in der Tabelle
          <select value={settings.gradeInput ?? 'auto'} onChange={(e) => update({ gradeInput: e.target.value as GradeInputMode })}>
            {(Object.keys(GRADE_INPUT_LABELS) as GradeInputMode[]).map((m) => (
              <option key={m} value={m}>
                {GRADE_INPUT_LABELS[m]}
              </option>
            ))}
          </select>
        </label>
        <p className="hint">
          Mit dem Tastenfeld tippst du Noten über Schaltflächen ein, ohne Bildschirmtastatur. Über „⌨ Tastatur“ im Tastenfeld kommst du trotzdem an die Tastatur. Diese Einstellung gilt nur für dieses Gerät.
        </p>
      </section>
      <section className="card shortcuts">
        <h3>Tastaturkürzel am Computer</h3>
        <p className="hint">Auf dem Mac ⌘ statt Strg.</p>
        <table className="mini">
          <tbody>
            <tr><td>Strg+K oder Strg+F</td><td>Suchen (Schüler, Kurs, Leistung)</td></tr>
            <tr><td>Strg+L</td><td>Neue Leistung</td></tr>
            <tr><td>Strg+E</td><td>Exportieren</td></tr>
            <tr><td>Enter, Tab, Pfeiltasten</td><td>In der Notentabelle weiterspringen</td></tr>
            <tr><td>Esc</td><td>Fenster schließen</td></tr>
          </tbody>
        </table>
      </section>
      <SecuritySection />
      <BackupSection />
      <ExportSection />
      <section className="card">
        <h3>Deine Daten</h3>
        <p className="hint">
          Alle Daten bleiben verschlüsselt auf diesem Gerät. Beim Abgleich verlässt nur eine verschlüsselte Datei das Gerät. Es gibt kein Konto, keine Werbung und keine Tracker.
        </p>
      </section>
    </div>
  )
}

function BiometryToggle() {
  const [kind, setKind] = useState<BioKind | null>(null)
  const [on, setOn] = useState(biometryEnabled())
  const [asking, setAsking] = useState(false)
  const [pin, setPin] = useState('')
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    void biometryKind().then(setKind)
  }, [])
  if (!kind) return null
  return (
    <>
      <label className="check">
        <input
          type="checkbox"
          checked={on}
          onChange={async (e) => {
            if (e.target.checked) setAsking(true)
            else {
              await disableBiometry()
              setOn(false)
            }
          }}
        />
        Mit {kind} entsperren
      </label>
      {asking && (
        <form
          className="grid2"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!(await unlock(pin))) return setErr('Die PIN stimmt nicht.')
            if (!(await enableBiometry(pin))) return setErr(`${kind} konnte nicht eingerichtet werden.`)
            setOn(true)
            setAsking(false)
            setPin('')
            setErr(null)
          }}
        >
          <label>
            Zur Bestätigung deine PIN
            <input type="password" inputMode="numeric" autoFocus value={pin} onChange={(e) => setPin(e.target.value)} />
          </label>
          <button className="primary">{kind} einschalten</button>
        </form>
      )}
      {err && <p className="error">{err}</p>}
    </>
  )
}

function SecuritySection() {
  const [open, setOpen] = useState(false)
  const [oldPin, setOldPin] = useState('')
  const [newPin, setNewPin] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <section className="card">
      <h3>Sicherheit</h3>
      <p className="hint">Die App sperrt sich nach 5 Minuten im Hintergrund von selbst.</p>
      <BiometryToggle />
      <div className="row-btns">
        <button className="secondary" onClick={lockNow}>
          🔒 Jetzt sperren
        </button>
        <button className="secondary" onClick={() => setOpen(!open)}>
          PIN ändern
        </button>
      </div>
      {open && (
        <form
          className="grid2"
          onSubmit={async (e) => {
            e.preventDefault()
            if (newPin.length < 4) return setMsg({ ok: false, text: 'Die neue PIN braucht mindestens 4 Zeichen.' })
            const ok = await changePin(oldPin, newPin)
            if (ok && biometryEnabled()) await enableBiometry(newPin)
            setMsg(ok ? { ok, text: 'PIN geändert.' } : { ok, text: 'Die alte PIN stimmt nicht.' })
            if (ok) {
              setOpen(false)
              setOldPin('')
              setNewPin('')
            }
          }}
        >
          <label>
            Alte PIN
            <input type="password" inputMode="numeric" value={oldPin} onChange={(e) => setOldPin(e.target.value)} />
          </label>
          <label>
            Neue PIN
            <input type="password" inputMode="numeric" value={newPin} onChange={(e) => setNewPin(e.target.value)} />
          </label>
          <button className="primary">Speichern</button>
        </form>
      )}
      {msg && <p className={msg.ok ? 'ok-msg' : 'error'}>{msg.text}</p>}
    </section>
  )
}

const fmtDate = (ts: number) =>
  new Date(ts).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function BackupSection() {
  const data = useStore((s) => s.data)
  const replaceAll = useStore((s) => s.replaceAll)
  const [list, setList] = useState<BackupEntry[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const [fileToOpen, setFileToOpen] = useState<BackupFile | null>(null)
  const [pin, setPin] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void flushSave().then(listBackups).then(setList)
  }, [data])

  return (
    <section className="card">
      <h3>Sicherungen</h3>
      <p className="hint">
        Jeden Tag wird automatisch eine verschlüsselte Sicherung angelegt. Die letzten 14 Tage bleiben erhalten.
      </p>
      <ul className="backup-list">
        {list.map((b, i) => (
          <li key={b.id}>
            <span>
              {fmtDate(b.createdAt)} · {b.courses} Kurse, {b.students} Schüler
              {i === 0 && <span className="hint"> (aktuell)</span>}
            </span>
            {i > 0 && (
              <button
                className="secondary small"
                onClick={async () => {
                  const d = await readBackup(b.id)
                  if (d) {
                    replaceAll(d)
                    setMsg(`Stand vom ${fmtDate(b.createdAt)} wiederhergestellt.`)
                  }
                }}
              >
                Wiederherstellen
              </button>
            )}
          </li>
        ))}
        {list.length === 0 && <li className="hint">Noch keine Sicherung.</li>}
      </ul>
      <div className="row-btns">
        <button
          className="secondary"
          onClick={async () => {
            const f = await makeBackupFile(data)
            downloadFile(`notenapp-sicherung-${dateStamp()}.notenapp`, JSON.stringify(f))
          }}
        >
          Sicherungsdatei speichern
        </button>
        <button className="secondary" onClick={() => fileRef.current?.click()}>
          Sicherungsdatei öffnen …
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".notenapp,application/json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              const parsed = JSON.parse(await f.text()) as BackupFile
              if (parsed.format !== 'notenapp-backup') throw new Error()
              setFileToOpen(parsed)
              setErr(null)
            } catch {
              setErr('Das ist keine Sicherungsdatei der Notenapp.')
            }
          }}
        />
      </div>
      <p className="hint">Die Sicherungsdatei ist verschlüsselt. Zum Öffnen brauchst du die PIN, die beim Speichern galt.</p>
      {fileToOpen && (
        <form
          className="grid2"
          onSubmit={async (e) => {
            e.preventDefault()
            const d = await openBackupFile(fileToOpen, pin)
            const n = d && normalizeData(d)
            if (!n) return setErr('Die PIN passt nicht zu dieser Sicherung.')
            replaceAll(n)
            setFileToOpen(null)
            setPin('')
            setErr(null)
            setMsg(`Sicherung vom ${fmtDate(fileToOpen.createdAt)} geladen.`)
          }}
        >
          <label>
            PIN dieser Sicherung
            <input type="password" inputMode="numeric" autoFocus value={pin} onChange={(e) => setPin(e.target.value)} />
          </label>
          <button className="primary">Sicherung laden</button>
        </form>
      )}
      {err && <p className="error">{err}</p>}
      {msg && <p className="ok-msg">{msg} Mit „Rückgängig“ unten kannst du das zurücknehmen.</p>}
    </section>
  )
}

function ExportSection() {
  const data = useStore((s) => s.data)
  const replaceAll = useStore((s) => s.replaceAll)
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  return (
    <section className="card">
      <h3>Alle Daten als offene Datei</h3>
      <p className="hint">
        Export als JSON-Datei, lesbar ohne die App. Achtung: Diese Datei ist <strong>nicht verschlüsselt</strong>.
      </p>
      <div className="row-btns">
        <button
          className="secondary"
          onClick={() => downloadFile(`notenapp-daten-${dateStamp()}.json`, JSON.stringify(data, null, 2))}
        >
          Als JSON exportieren
        </button>
        <button className="secondary" onClick={() => fileRef.current?.click()}>
          JSON importieren …
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              const d = normalizeData(JSON.parse(await f.text()))
              if (!d) throw new Error()
              replaceAll(d)
              setMsg({ ok: true, text: `${d.courses.length} Kurse importiert. Mit „Rückgängig“ kannst du das zurücknehmen.` })
            } catch {
              setMsg({ ok: false, text: 'Diese Datei kann die Notenapp nicht lesen.' })
            }
          }}
        />
      </div>
      {msg && <p className={msg.ok ? 'ok-msg' : 'error'}>{msg.text}</p>}
    </section>
  )
}
