// Abgleich über einen selbst gewählten WebDAV-Speicher (T4, T5, T6).
// Auf dem Server liegt nur eine verschlüsselte Datei. Der Schlüssel kommt aus dem
// Sync-Passwort, das nur auf den eigenen Geräten bekannt ist (Ende-zu-Ende).
import { create } from 'zustand'
import { deriveDataKey, newSalt, PBKDF2_ITERATIONS, seal, unseal, type Sealed } from '../crypto'
import type { AppData } from '../model'
import { flushSave, useStore } from '../store'
import { deleteSecret, getSecret, putSecret } from '../storage'
import { countChanges, differs, flatten, merge, restoreMissing, SYNC_SCHEMA, unflatten, type Conflict, type Flat } from './merge'
import { DavError, getFile, joinUrl, makeFolder, putFile, type DavConfig } from './webdav'

export const SYNC_FOLDER = 'Notenapp'
export const SYNC_FILE = 'notenapp-sync.enc'

export interface SyncConfig extends DavConfig {
  /** Passwort zum Verschlüsseln der Sync-Datei (auf allen Geräten gleich) */
  syncPassword: string
}

interface SyncMeta {
  base: Flat
  lastSync: number
  etag: string | null
  conflicts: Conflict[]
}

interface RemoteEnvelope {
  format: 'notenapp-sync'
  v: 1
  salt: string
  iterations: number
  updatedAt: number
  data: Sealed
}

interface RemotePayload {
  flat: Flat
  courseOrder: string[]
  /** fehlt bei Dateien von App-Versionen bis 2.2 */
  schema?: number
}

export type SyncStatus = 'aus' | 'bereit' | 'laeuft' | 'fehler' | 'offline'

interface SyncState {
  configured: boolean
  status: SyncStatus
  pending: number
  lastSync: number | null
  error: string | null
  conflicts: Conflict[]
}

export const useSync = create<SyncState>(() => ({
  configured: false,
  status: 'aus',
  pending: 0,
  lastSync: null,
  error: null,
  conflicts: [],
}))

let config: SyncConfig | null = null
let meta: SyncMeta | null = null
let keyCache: { salt: string; pw: string; key: CryptoKey } | null = null
let running: Promise<void> | null = null

const fileUrl = (c: SyncConfig) => joinUrl(c.url, SYNC_FOLDER, SYNC_FILE)
const folderUrl = (c: SyncConfig) => joinUrl(c.url, SYNC_FOLDER)

async function keyFor(salt: string, iterations: number, pw: string) {
  if (keyCache && keyCache.salt === salt && keyCache.pw === pw) return keyCache.key
  const key = await deriveDataKey(pw, salt, iterations)
  keyCache = { salt, pw, key }
  return key
}

function refreshPending() {
  if (!meta) return useSync.setState({ pending: 0 })
  useSync.setState({ pending: countChanges(meta.base, flatten(useStore.getState().data)) })
}

/** Nach dem Entsperren: gespeicherte Einstellungen laden und abgleichen. */
export async function initSync() {
  config = await getSecret<SyncConfig>('sync-config')
  meta = await getSecret<SyncMeta>('sync-meta')
  useSync.setState({
    configured: !!config,
    status: config ? 'bereit' : 'aus',
    lastSync: meta?.lastSync ?? null,
    conflicts: meta?.conflicts ?? [],
    error: null,
  })
  refreshPending()
  if (config) void syncNow()
}

/** Beim Sperren alles aus dem Arbeitsspeicher entfernen. */
export function resetSync() {
  config = null
  meta = null
  keyCache = null
  useSync.setState({ configured: false, status: 'aus', pending: 0, lastSync: null, error: null, conflicts: [] })
}

/**
 * Speicher verbinden. Prüft Zugang und Sync-Passwort, bevor gespeichert wird.
 * Gibt eine Fehlermeldung zurück oder null bei Erfolg.
 */
export async function connect(c: SyncConfig): Promise<string | null> {
  try {
    const remote = await getFile(c, fileUrl(c))
    if (remote) {
      const env = JSON.parse(remote.text) as RemoteEnvelope
      try {
        await unseal(await keyFor(env.salt, env.iterations, c.syncPassword), env.data)
      } catch {
        return 'Auf dem Speicher liegen schon Notenapp-Daten, aber das Sync-Passwort passt nicht dazu. Nimm das Passwort, das du auf dem anderen Gerät gewählt hast.'
      }
    } else {
      await makeFolder(c, folderUrl(c))
    }
  } catch (e) {
    return e instanceof DavError ? e.message : 'Unbekannter Fehler beim Verbinden.'
  }
  config = c
  meta = null
  await putSecret('sync-config', c)
  await deleteSecret('sync-meta')
  useSync.setState({ configured: true, status: 'bereit', error: null, conflicts: [] })
  await syncNow()
  return useSync.getState().error
}

export async function disconnect() {
  config = null
  meta = null
  keyCache = null
  await deleteSecret('sync-config')
  await deleteSecret('sync-meta')
  useSync.setState({ configured: false, status: 'aus', pending: 0, lastSync: null, error: null, conflicts: [] })
}

/** Jetzt abgleichen. Läuft schon ein Abgleich, wird auf ihn gewartet. */
export function syncNow(): Promise<void> {
  if (!config) return Promise.resolve()
  if (!running) running = runSync().finally(() => (running = null))
  return running
}

async function runSync() {
  const c = config!
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    useSync.setState({ status: 'offline', error: null })
    refreshPending()
    return
  }
  useSync.setState({ status: 'laeuft', error: null })
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (await syncOnce(c)) {
        useSync.setState({ status: 'bereit', lastSync: meta!.lastSync, conflicts: meta!.conflicts })
        refreshPending()
        return
      }
    }
    throw new DavError('konflikt', 'Ein anderes Gerät gleicht gerade ab. Bitte gleich noch einmal versuchen.')
  } catch (e) {
    useSync.setState({ status: 'fehler', error: e instanceof DavError ? e.message : 'Der Abgleich ist fehlgeschlagen.' })
    refreshPending()
  }
}

/** Ein Durchgang. false = jemand anderes war schneller, bitte wiederholen. */
async function syncOnce(c: SyncConfig): Promise<boolean> {
  await flushSave()
  const before = useStore.getState().data
  const mine = flatten(before)

  const remote = await getFile(c, fileUrl(c))
  let env: RemoteEnvelope | null = null
  let theirs: Flat = {}
  /** Inhalt der Datei, wie sie wirklich auf dem Speicher liegt */
  let uploaded: Flat = {}
  if (remote) {
    env = JSON.parse(remote.text) as RemoteEnvelope
    const k = await keyFor(env.salt, env.iterations, c.syncPassword)
    try {
      const p = await unseal<RemotePayload>(k, env.data)
      theirs = (p.schema ?? 1) < SYNC_SCHEMA ? restoreMissing(meta?.base ?? {}, p.flat) : p.flat
      uploaded = p.flat
    } catch {
      throw new DavError('anmeldung', 'Das Sync-Passwort passt nicht zu den Daten auf dem Speicher.')
    }
  }

  const base = meta?.base ?? {}
  const r = merge(base, mine, theirs, true)

  // Hat sich während des Abgleichs lokal etwas geändert? Dann neu beginnen.
  if (useStore.getState().data !== before) return false

  const order = before.courses.map((x) => x.id)
  const next: AppData = unflatten(r.merged, before.settings, order)
  if (r.pulled > 0 || countChanges(mine, r.merged) > 0) useStore.getState().replaceFromSync(next)

  // Auch eine reine Umsortierung hochladen, sonst holt der nächste Abgleich die alte Reihenfolge zurück
  if (!remote || differs(uploaded, r.merged)) {
    const salt = env?.salt ?? newSalt()
    const iterations = env?.iterations ?? PBKDF2_ITERATIONS
    const k = await keyFor(salt, iterations, c.syncPassword)
    const payload: RemotePayload = { flat: r.merged, courseOrder: order, schema: SYNC_SCHEMA }
    const out: RemoteEnvelope = { format: 'notenapp-sync', v: 1, salt, iterations, updatedAt: Date.now(), data: await seal(k, payload) }
    try {
      await putFile(c, fileUrl(c), JSON.stringify(out), remote ? remote.etag ?? undefined : null)
    } catch (e) {
      if (e instanceof DavError && e.kind === 'konflikt') return false
      if (e instanceof DavError && (e.status === 404 || e.status === 409)) {
        await makeFolder(c, folderUrl(c))
        await putFile(c, fileUrl(c), JSON.stringify(out), null)
      } else throw e
    }
  }

  // Konflikte sammeln (ältere zum selben Eintrag ersetzen)
  const old = (meta?.conflicts ?? []).filter((x) => !r.conflicts.some((n) => n.key === x.key))
  meta = { base: r.merged, lastSync: Date.now(), etag: null, conflicts: [...old, ...r.conflicts] }
  await putSecret('sync-meta', meta)
  return true
}

/** Konflikt von Hand entscheiden: gewählte Version gilt, beim nächsten Abgleich überall. */
export async function resolveConflict(key: string, choice: 'mine' | 'theirs') {
  if (!meta) return
  const cf = meta.conflicts.find((x) => x.key === key)
  if (!cf) return
  const value = choice === 'mine' ? cf.mine : cf.theirs
  const data = useStore.getState().data
  const flat = flatten(data)
  if (value === undefined) delete flat[key]
  else flat[key] = value
  useStore.getState().replaceFromSync(unflatten(flat, data.settings, data.courses.map((x) => x.id)))
  meta = { ...meta, conflicts: meta.conflicts.filter((x) => x.key !== key) }
  await putSecret('sync-meta', meta)
  useSync.setState({ conflicts: meta.conflicts })
  void syncNow()
}

// Automatik: nach Änderungen (15 s Ruhe), wenn das Netz zurückkommt, und alle 5 Minuten.
let changeTimer: ReturnType<typeof setTimeout> | undefined
useStore.subscribe((s, prev) => {
  if (s.data === prev.data || !config) return
  refreshPending()
  clearTimeout(changeTimer)
  changeTimer = setTimeout(() => void syncNow(), 15_000)
})
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void syncNow())
  setInterval(() => void syncNow(), 5 * 60_000)
}
