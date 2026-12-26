import { useState } from 'react'
import { PROVIDERS, webdavUrl, type ProviderId } from '../lib/sync/presets'
import { formatGrade } from '../lib/grading'
import type { GradingSystem } from '../lib/model'
import { useStore } from '../lib/store'
import { describeConflict, type Conflict } from '../lib/sync/merge'
import { connect, disconnect, resolveConflict, syncNow, useSync } from '../lib/sync/engine'

const time = (ts: number | null) =>
  ts ? new Date(ts).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–'

/** Kurze Statusanzeige (T6), z. B. „Alles synchron“ oder „3 Änderungen ausstehend“. */
export function SyncBadge({ onClick }: { onClick?: () => void }) {
  const s = useSync()
  if (!s.configured) return null
  let text: string
  let cls = 'ok'
  if (s.status === 'laeuft') text = 'Gleiche ab …'
  else if (s.status === 'offline') {
    text = s.pending ? `Offline · ${s.pending} warten` : 'Offline'
    cls = 'warn'
  }
  else if (s.status === 'fehler') {
    text = s.pending ? `Nicht synchron · ${s.pending} ausstehend` : 'Abgleich gestört'
    cls = 'err'
  } else if (s.conflicts.length) {
    text = `${s.conflicts.length} Konflikt${s.conflicts.length > 1 ? 'e' : ''} prüfen`
    cls = 'warn'
  } else if (s.pending) {
    text = `${s.pending} Änderung${s.pending > 1 ? 'en' : ''} ausstehend`
    cls = 'warn'
  } else text = 'Alles synchron'
  return (
    <button className={`sync-badge ${cls}`} onClick={onClick} title={s.error ?? `Letzter Abgleich: ${time(s.lastSync)}`}>
      <span className="dot" /> {text}
    </button>
  )
}

function describeValue(key: string, v: unknown, system: GradingSystem): string {
  if (v === undefined) return 'gelöscht'
  const kind = key.split('/')[2]
  const o = v as Record<string, unknown>
  switch (kind) {
    case 'g':
      return `${o.points == null ? 'keine Note' : formatGrade(o.points as number, system)}${o.note ? ` („${o.note}“)` : ''}`
    case 's':
      return [`${o.firstName} ${o.lastName}`, o.className, o.gender].filter(Boolean).join(', ')
    case 'o':
      return `${formatGrade(o.points as number, system)} – ${o.reason}`
    case 'n':
      return String(o.text)
    case 'a':
      return `${o.title}, ×${o.factor}`
    case 'meta':
      return String(o.name)
    default:
      return JSON.stringify(v)
  }
}

function ConflictRow({ c }: { c: Conflict }) {
  const data = useStore((s) => s.data)
  const system = data.courses.find((x) => x.id === c.key.split('/')[1])?.system ?? 'punkte'
  return (
    <li className="conflict">
      <div>
        <strong>{describeConflict(c.key, data)}</strong>
      </div>
      <div className="conflict-choices">
        <button className={c.kept === 'mine' ? 'secondary on' : 'secondary'} onClick={() => void resolveConflict(c.key, 'mine')}>
          Dieses Gerät: {describeValue(c.key, c.mine, system)}
        </button>
        <button className={c.kept === 'theirs' ? 'secondary on' : 'secondary'} onClick={() => void resolveConflict(c.key, 'theirs')}>
          Anderes Gerät: {describeValue(c.key, c.theirs, system)}
        </button>
      </div>
    </li>
  )
}

/** ⓘ mit kurzer Erklärung: am Computer beim Darüberfahren, am Handy beim Antippen (Issue 2). */
function Info({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  return (
    <span className="info">
      <button
        type="button"
        className="info-btn"
        aria-label="Erklärung"
        aria-expanded={open}
        title={text}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.preventDefault()
          setOpen(!open)
        }}
      >
        ⓘ
      </button>
      {open && (
        <span className="info-pop" role="note">
          {text}
        </span>
      )}
    </span>
  )
}

/** Einstellungen für den Abgleich über WebDAV, z. B. iServ (T4–T6). */
export function SyncSection() {
  const s = useSync()
  const [provider, setProvider] = useState<ProviderId>('iserv')
  const [url, setUrl] = useState('')
  const [user, setUser] = useState('')
  const [password, setPassword] = useState('')
  const [syncPassword, setSyncPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const prov = PROVIDERS.find((p) => p.id === provider)!
  const [err, setErr] = useState<string | null>(null)

  return (
    <section className="card" id="sync">
      <h3>Abgleich zwischen Geräten</h3>
      {s.configured ? (
        <>
          <p>
            <SyncBadge /> <span className="hint">Letzter Abgleich: {time(s.lastSync)}</span>
          </p>
          {s.error && <p className="error">{s.error}</p>}
          {s.conflicts.length > 0 && (
            <>
              <p className="hint">
                Diese Einträge wurden auf zwei Geräten verschieden geändert. Vorläufig gilt die neuere Änderung (markiert).
                Tippe an, welche Version richtig ist.
              </p>
              <ul className="conflicts">
                {s.conflicts.map((c) => (
                  <ConflictRow key={c.key} c={c} />
                ))}
              </ul>
            </>
          )}
          <div className="row-btns">
            <button className="primary" disabled={s.status === 'laeuft'} onClick={() => void syncNow()}>
              Jetzt abgleichen
            </button>
            <button className="danger-link" onClick={() => void disconnect()}>
              Verbindung trennen
            </button>
          </div>
        </>
      ) : (
        <form
          className="sync-form"
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            setErr(null)
            const msg = await connect({ url: webdavUrl(provider, url, user), user: user.trim(), password, syncPassword })
            setBusy(false)
            if (msg) setErr(msg)
            else {
              setPassword('')
              setSyncPassword('')
            }
          }}
        >
          <p className="hint">
            Deine Noten werden über deinen eigenen Speicher (z. B. iServ, Nextcloud) zwischen Computer und Handy abgeglichen.
            Dort liegt nur eine verschlüsselte Datei im Ordner „Notenapp“.
          </p>
          <div className="seg" role="radiogroup" aria-label="Speicher">
            {PROVIDERS.map((p) => (
              <button
                type="button"
                key={p.id}
                role="radio"
                aria-checked={provider === p.id}
                className={provider === p.id ? 'on' : ''}
                onClick={() => setProvider(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="grid2">
            <label>
              <span>
                {prov.hostLabel} <Info text={prov.hostHelp} />
              </span>
              <input
                required
                type={provider === 'andere' ? 'url' : 'text'}
                inputMode="url"
                autoCapitalize="off"
                autoCorrect="off"
                placeholder={prov.hostPlaceholder}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
            <label>
              <span>
                Benutzername <Info text={prov.userHelp} />
              </span>
              <input
                required
                autoComplete="username"
                autoCapitalize="off"
                placeholder={prov.userPlaceholder}
                value={user}
                onChange={(e) => setUser(e.target.value)}
              />
            </label>
            <label>
              Passwort für den Speicher
              <input required type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <label>
              <span>
                Sync-Passwort (auf allen Geräten gleich){' '}
                <Info text="Ein eigenes Passwort nur für die Notenapp. Damit wird die Datei verschlüsselt, bevor sie auf den Server geht. Auf jedem Gerät, das du verbindest, gibst du dasselbe Sync-Passwort ein." />
              </span>
              <input required minLength={8} type="password" autoComplete="new-password" value={syncPassword} onChange={(e) => setSyncPassword(e.target.value)} />
            </label>
          </div>
          <p className="hint">
            Das Sync-Passwort verschlüsselt die Datei auf dem Server. Wähle ein langes, das du nirgends sonst nutzt (mindestens 8
            Zeichen). Ohne dieses Passwort kann niemand die Daten lesen, auch die Schule nicht.
          </p>
          {provider !== 'andere' && webdavUrl(provider, url, user) && (
            <p className="hint">
              Verbindet mit: <code>{webdavUrl(provider, url, user)}</code>
            </p>
          )}
          {err && <p className="error">{err}</p>}
          <div className="row-btns">
            <button className="primary" disabled={busy}>
              {busy ? 'Verbinde …' : 'Verbinden'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
