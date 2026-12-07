import { del, get, set } from 'idb-keyval'
import { openVault, rewrapVault, createVault, seal, unseal, type Sealed, type VaultMeta } from './crypto'
import type { AppData } from './model'

// Lokale Speicherung (IndexedDB), komplett verschlüsselt (T3).
// Ohne PIN ist nichts lesbar. Dazu tägliche Sicherungen mit mehreren Versionen (T7).

const K_META = 'vault-meta'
const K_DATA = 'data-enc'
const K_BACKUPS = 'backups'
const K_LEGACY = 'notenapp-data' // unverschlüsselt aus der ersten Testversion
export const MAX_BACKUPS = 14

let key: CryptoKey | null = null

export interface BackupEntry {
  id: string
  createdAt: number
  /** Kurse und Schüler zur Anzeige in der Liste */
  courses: number
  students: number
  sealed: Sealed
}

export interface BackupFile {
  format: 'notenapp-backup'
  v: 1
  createdAt: number
  vault: VaultMeta
  data: Sealed
}

export const hasVault = async () => (await get(K_META)) !== undefined
export const isUnlocked = () => key !== null
export const lock = () => {
  key = null
}

/** Erste Einrichtung: PIN festlegen. Übernimmt unverschlüsselte Altdaten. */
export async function setupVault(pin: string): Promise<AppData | null> {
  const v = await createVault(pin)
  key = v.key
  await set(K_META, v.meta)
  const legacy = (await get(K_LEGACY)) as AppData | undefined
  if (legacy) {
    await saveData(legacy)
    await del(K_LEGACY)
    return legacy
  }
  return null
}

/** Entsperren. Gibt false bei falscher PIN zurück. */
export async function unlock(pin: string): Promise<boolean> {
  const meta = (await get(K_META)) as VaultMeta
  try {
    key = await openVault(pin, meta)
    return true
  } catch {
    return false
  }
}

export async function changePin(oldPin: string, newPin: string): Promise<boolean> {
  const meta = (await get(K_META)) as VaultMeta
  let k: CryptoKey
  try {
    k = await openVault(oldPin, meta)
  } catch {
    return false
  }
  await set(K_META, await rewrapVault(k, newPin))
  return true
}

export async function loadData(): Promise<AppData | null> {
  if (!key) return null
  const s = (await get(K_DATA)) as Sealed | undefined
  return s ? unseal<AppData>(key, s) : null
}

export async function saveData(d: AppData): Promise<void> {
  if (!key) return
  const sealed = await seal(key, d)
  await set(K_DATA, sealed)
  await autoBackup(d, sealed)
}

const dayOf = (ts: number) => new Date(ts).toDateString()
const counts = (d: AppData) => ({
  courses: d.courses.length,
  students: d.courses.reduce((n, c) => n + c.students.length, 0),
})

/** Einmal pro Tag eine Sicherung behalten; die letzten 14 Tage bleiben erhalten. */
async function autoBackup(d: AppData, sealed: Sealed) {
  const list = ((await get(K_BACKUPS)) as BackupEntry[] | undefined) ?? []
  const now = Date.now()
  const entry: BackupEntry = { id: String(now), createdAt: now, ...counts(d), sealed }
  if (list.length && dayOf(list[0].createdAt) === dayOf(now)) list[0] = entry
  else list.unshift(entry)
  await set(K_BACKUPS, list.slice(0, MAX_BACKUPS))
}

export async function listBackups(): Promise<BackupEntry[]> {
  return ((await get(K_BACKUPS)) as BackupEntry[] | undefined) ?? []
}

export async function readBackup(id: string): Promise<AppData | null> {
  if (!key) return null
  const b = (await listBackups()).find((x) => x.id === id)
  return b ? unseal<AppData>(key, b.sealed) : null
}

/** Verschlüsselte Sicherungsdatei zum Herunterladen. Öffnen nur mit der PIN. */
export async function makeBackupFile(d: AppData): Promise<BackupFile> {
  if (!key) throw new Error('gesperrt')
  return {
    format: 'notenapp-backup',
    v: 1,
    createdAt: Date.now(),
    vault: (await get(K_META)) as VaultMeta,
    data: await seal(key, d),
  }
}

/** Sicherungsdatei öffnen (PIN zum Zeitpunkt der Sicherung). */
export async function openBackupFile(file: BackupFile, pin: string): Promise<AppData | null> {
  try {
    const k = await openVault(pin, file.vault)
    return await unseal<AppData>(k, file.data)
  } catch {
    return null
  }
}

/** Beliebige Werte verschlüsselt ablegen (z. B. Sync-Zugangsdaten). */
export async function putSecret(name: string, value: unknown): Promise<void> {
  if (!key) throw new Error('gesperrt')
  await set(`secret-${name}`, await seal(key, value))
}

export async function getSecret<T>(name: string): Promise<T | null> {
  if (!key) return null
  const s = (await get(`secret-${name}`)) as Sealed | undefined
  return s ? unseal<T>(key, s) : null
}

export async function deleteSecret(name: string): Promise<void> {
  await del(`secret-${name}`)
}
