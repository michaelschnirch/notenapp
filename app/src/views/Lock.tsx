import { useEffect, useState, type ReactNode } from 'react'
import { flushSave, useStore } from '../lib/store'
import { hasVault, lock, setupVault, unlock } from '../lib/storage'
import { initSync, resetSync } from '../lib/sync/engine'
import { biometryEnabled, pinFromBiometry } from '../lib/biometry'

const AUTO_LOCK_MS = 5 * 60 * 1000

/**
 * Sperre der App (T3): beim ersten Start PIN festlegen, danach bei jedem Start entsperren.
 * Nach 5 Minuten im Hintergrund sperrt sich die App von selbst.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const load = useStore((s) => s.load)
  const clear = useStore((s) => s.clear)
  const [state, setState] = useState<'pruefen' | 'einrichten' | 'gesperrt' | 'offen'>('pruefen')

  useEffect(() => {
    void hasVault().then((v) => setState(v ? 'gesperrt' : 'einrichten'))
  }, [])

  useEffect(() => {
    if (state !== 'offen') return
    let hiddenAt = 0
    const doLock = async () => {
      await flushSave()
      resetSync()
      lock()
      clear()
      setState('gesperrt')
    }
    const onVis = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > AUTO_LOCK_MS) void doLock()
    }
    const onLockEvent = () => void doLock()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('notenapp-lock', onLockEvent)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('notenapp-lock', onLockEvent)
    }
  }, [state, clear])

  if (state === 'pruefen') return null
  if (state === 'offen') return <>{children}</>
  if (state === 'einrichten')
    return (
      <SetupPin
        onDone={async (pin) => {
          await setupVault(pin)
          await load()
          setState('offen')
          void initSync()
        }}
      />
    )
  return (
    <UnlockScreen
      onTry={async (pin) => {
        if (!(await unlock(pin))) return false
        await load()
        setState('offen')
        void initSync()
        return true
      }}
    />
  )
}

/** Sperrt die App sofort (z. B. Knopf in den Einstellungen). */
export const lockNow = () => window.dispatchEvent(new Event('notenapp-lock'))

function SetupPin({ onDone }: { onDone: (pin: string) => Promise<void> }) {
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [busy, setBusy] = useState(false)
  const tooShort = pin.length < 4
  const mismatch = pin2.length > 0 && pin !== pin2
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
        <div className="lock-ico">🔒</div>
        <h1>PIN festlegen</h1>
        <p className="hint">
          Deine Noten werden auf diesem Gerät verschlüsselt gespeichert. Nur mit der PIN kann man sie lesen. Merke sie dir
          gut: Ohne PIN lassen sich die Daten nicht wiederherstellen.
        </p>
        <label>
          PIN (mindestens 4 Zeichen, besser 6 oder mehr)
          <input type="password" inputMode="numeric" autoComplete="new-password" autoFocus value={pin} onChange={(e) => setPin(e.target.value)} />
        </label>
        <label>
          PIN wiederholen
          <input type="password" inputMode="numeric" autoComplete="new-password" value={pin2} onChange={(e) => setPin2(e.target.value)} />
        </label>
        {mismatch && <p className="error">Die beiden PINs sind verschieden.</p>}
        <button className="primary big-btn" disabled={tooShort || pin !== pin2 || busy}>
          {busy ? 'Einen Moment …' : 'Weiter'}
        </button>
      </form>
    </div>
  )
}

function UnlockScreen({ onTry }: { onTry: (pin: string) => Promise<boolean> }) {
  const [pin, setPin] = useState('')
  const [err, setErr] = useState(false)
  const [busy, setBusy] = useState(false)
  const bio = biometryEnabled()
  const tryBio = async () => {
    const p = await pinFromBiometry()
    if (p) {
      setBusy(true)
      if (!(await onTry(p))) setBusy(false)
    }
  }
  useEffect(() => {
    if (bio) void tryBio()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="onboarding">
      <form
        className="card lock-card"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          const ok = await onTry(pin)
          if (!ok) {
            setErr(true)
            setPin('')
            setBusy(false)
          }
        }}
      >
        <div className="lock-ico">🔒</div>
        <h1>Notenapp entsperren</h1>
        <label>
          PIN
          <input
            type="password"
            inputMode="numeric"
            autoComplete="current-password"
            autoFocus
            value={pin}
            onChange={(e) => {
              setPin(e.target.value)
              setErr(false)
            }}
          />
        </label>
        {err && <p className="error">Falsche PIN. Bitte noch einmal.</p>}
        <button className="primary big-btn" disabled={!pin || busy}>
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
