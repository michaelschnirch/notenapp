import { useEffect, useState, type ReactNode } from 'react'
import { biometryEnabled, pinFromBiometry } from '../lib/biometry'
import { flushSave, useStore } from '../lib/store'
import { hasVault, lock, setupVault, unlock } from '../lib/storage'
import { initSync, resetSync } from '../lib/sync/engine'
import { lockoutMs, weakPin } from '../lib/security'

/** Sperre nach 5 Minuten im Hintergrund oder 15 Minuten ohne Eingabe (z. B. Rechner am Beamer). */
const HIDDEN_LOCK_MS = 5 * 60 * 1000
const IDLE_LOCK_MS = 15 * 60 * 1000
const FAIL_KEY = 'notenapp-pin-fails'

const readFails = (): { n: number; at: number } => {
  try {
    return JSON.parse(localStorage.getItem(FAIL_KEY) ?? '') as { n: number; at: number }
  } catch {
    return { n: 0, at: 0 }
  }
}

let windowLockPromise: Promise<boolean> | null = null
/** Exklusive Sperre, solange dieses Fenster offen ist (einmal pro Seite angefordert). */
function windowLock(): Promise<boolean> {
  if (!navigator.locks) return Promise.resolve(true)
  windowLockPromise ??= new Promise<boolean>((resolve) => {
    void navigator.locks.request('notenapp-fenster', { ifAvailable: true }, (l) => {
      resolve(!!l)
      return l ? new Promise<void>(() => {}) : undefined
    })
  })
  return windowLockPromise
}

/**
 * Sperre der App (T3): beim ersten Start PIN festlegen, danach bei jedem Start entsperren.
 * Außerdem: nur ein offenes Fenster gleichzeitig (sonst überschreiben sich die Fenster gegenseitig).
 */
export function LockGate({ children }: { children: ReactNode }) {
  const load = useStore((s) => s.load)
  const clear = useStore((s) => s.clear)
  const [state, setState] = useState<'pruefen' | 'zweites-fenster' | 'einrichten' | 'gesperrt' | 'offen'>('pruefen')

  useEffect(() => {
    // Browser bitten, die Daten nicht bei Speicherknappheit zu löschen
    void navigator.storage?.persist?.()
    void windowLock().then((ok) => {
      if (!ok) return setState('zweites-fenster')
      void hasVault().then((v) => setState(v ? 'gesperrt' : 'einrichten'))
    })
  }, [])

  useEffect(() => {
    if (state !== 'offen') return
    let hiddenAt = 0
    let idle: ReturnType<typeof setTimeout>
    const doLock = async () => {
      await flushSave()
      resetSync()
      lock()
      clear()
      setState('gesperrt')
    }
    const resetIdle = () => {
      clearTimeout(idle)
      idle = setTimeout(() => void doLock(), IDLE_LOCK_MS)
    }
    const onVis = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > HIDDEN_LOCK_MS) void doLock()
    }
    const onLockEvent = () => void doLock()
    const acts = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    acts.forEach((a) => window.addEventListener(a, resetIdle, { passive: true }))
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('notenapp-lock', onLockEvent)
    resetIdle()
    return () => {
      clearTimeout(idle)
      acts.forEach((a) => window.removeEventListener(a, resetIdle))
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('notenapp-lock', onLockEvent)
    }
  }, [state, clear])

  const open = async () => {
    await load()
    setState('offen')
    void initSync()
  }

  if (state === 'pruefen') return null
  if (state === 'zweites-fenster')
    return (
      <div className="onboarding">
        <div className="card lock-card">
          <AppMark />
          <h1>Die Notenapp ist schon offen</h1>
          <p className="hint">
            Sie läuft bereits in einem anderen Fenster oder Tab. Damit sich nichts gegenseitig überschreibt, arbeite bitte dort
            weiter oder schließe das andere Fenster und lade diese Seite neu.
          </p>
          <button className="primary big-btn" onClick={() => location.reload()}>
            Neu laden
          </button>
        </div>
      </div>
    )
  if (state === 'offen') return <>{children}</>
  if (state === 'einrichten')
    return (
      <SetupPin
        onDone={async (pin) => {
          await setupVault(pin)
          await open()
        }}
      />
    )
  return (
    <UnlockScreen
      onTry={async (pin) => {
        if (!(await unlock(pin))) return false
        await open()
        return true
      }}
    />
  )
}

/** Sperrt die App sofort (z. B. Knopf in den Einstellungen). */
export const lockNow = () => window.dispatchEvent(new Event('notenapp-lock'))

function AppMark() {
  return (
    <div className="app-mark" aria-hidden="true">
      <span>15</span>
    </div>
  )
}

function SetupPin({ onDone }: { onDone: (pin: string) => Promise<void> }) {
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [busy, setBusy] = useState(false)
  const tooShort = pin.length < 4
  const mismatch = pin2.length > 0 && pin !== pin2
  const weak = !tooShort && weakPin(pin)
  return (
    <div className="onboarding">
      <form
        className="card lock-card"
        onSubmit={async (e) => {
          e.preventDefault()
          if (tooShort || pin !== pin2) return
          setBusy(true)
          await onDone(pin)
        }}
      >
        <AppMark />
        <h1>PIN festlegen</h1>
        <p className="hint">
          Deine Noten werden auf diesem Gerät verschlüsselt gespeichert. Nur mit der PIN kann man sie lesen. Merke sie dir
          gut: Ohne PIN lassen sich die Daten nicht wiederherstellen.
        </p>
        <label>
          PIN (mindestens 4 Zeichen, besser 6 oder mehr)
          <input type="password" inputMode="numeric" autoComplete="new-password" autoFocus value={pin} onChange={(e) => setPin(e.target.value)} />
        </label>
        {weak && <p className="warn-msg">Diese PIN ist leicht zu erraten. Nimm lieber eine andere.</p>}
        <label>
          PIN wiederholen
          <input type="password" inputMode="numeric" autoComplete="new-password" value={pin2} onChange={(e) => setPin2(e.target.value)} />
        </label>
        {mismatch && <p className="error">Die beiden PINs sind verschieden.</p>}
        <button className="primary big-btn" disabled={tooShort || pin !== pin2 || busy}>
          {busy ? 'Verschlüssele …' : 'Weiter'}
        </button>
      </form>
    </div>
  )
}

function UnlockScreen({ onTry }: { onTry: (pin: string) => Promise<boolean> }) {
  const [pin, setPin] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now())
  const fails = readFails()
  const waitUntil = fails.at + lockoutMs(fails.n)
  const waiting = waitUntil > now
  const bio = biometryEnabled()

  useEffect(() => {
    if (!waiting) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [waiting])

  const attempt = async (p: string, fromBio = false) => {
    setBusy(true)
    const ok = await onTry(p)
    if (ok) {
      localStorage.removeItem(FAIL_KEY)
      return
    }
    setBusy(false)
    setPin('')
    if (fromBio) return setErr('Die gespeicherte PIN passt nicht mehr. Bitte PIN eintippen.')
    const n = readFails().n + 1
    localStorage.setItem(FAIL_KEY, JSON.stringify({ n, at: Date.now() }))
    setNow(Date.now())
    setErr(lockoutMs(n) ? `Falsche PIN. Zum Schutz musst du kurz warten.` : 'Falsche PIN. Bitte noch einmal.')
  }
  const tryBio = async () => {
    const p = await pinFromBiometry()
    if (p) await attempt(p, true)
  }
  useEffect(() => {
    if (bio) void tryBio()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="onboarding">
      <form
        className="card lock-card"
        onSubmit={(e) => {
          e.preventDefault()
          if (!waiting && pin) void attempt(pin)
        }}
      >
        <AppMark />
        <h1>Notenapp entsperren</h1>
        <label>
          PIN
          <input
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            autoFocus
            disabled={waiting}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value)
              setErr(null)
            }}
          />
        </label>
        {err && <p className="error">{err}</p>}
        {waiting && <p className="hint">Nächster Versuch in {Math.ceil((waitUntil - now) / 1000)} Sekunden.</p>}
        <button className="primary big-btn" disabled={!pin || busy || waiting}>
          {busy ? 'Entsperre …' : 'Entsperren'}
        </button>
        {bio && (
          <button type="button" className="secondary" onClick={() => void tryBio()}>
            Mit Face ID / Fingerabdruck entsperren
          </button>
        )}
      </form>
    </div>
  )
}
