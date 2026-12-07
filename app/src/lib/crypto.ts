// Verschlüsselung (T3): AES-256-GCM über die Web Crypto API.
// Ein zufälliger Datenschlüssel verschlüsselt alle Daten. Er selbst wird mit einem
// Schlüssel aus der PIN (PBKDF2-SHA256) verschlüsselt gespeichert ("eingepackt").
// So kann die PIN geändert werden, ohne alle Daten neu zu verschlüsseln.

export const PBKDF2_ITERATIONS = 600_000

export interface VaultMeta {
  v: 1
  salt: string
  iterations: number
  wrapIv: string
  wrappedKey: string
}

export interface Sealed {
  iv: string
  ct: string
}

const enc = new TextEncoder()
const dec = new TextDecoder()

export const toB64 = (buf: ArrayBuffer | Uint8Array): string => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
export const fromB64 = (s: string): Uint8Array<ArrayBuffer> => {
  const bin = atob(s)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))

async function deriveKek(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  )
}

async function wrap(dek: CryptoKey, pin: string, iterations: number): Promise<VaultMeta> {
  const salt = random(16)
  const wrapIv = random(12)
  const kek = await deriveKek(pin, salt, iterations)
  const wrapped = await crypto.subtle.wrapKey('raw', dek, kek, { name: 'AES-GCM', iv: wrapIv })
  return { v: 1, salt: toB64(salt), iterations, wrapIv: toB64(wrapIv), wrappedKey: toB64(wrapped) }
}

/** Neuen Tresor anlegen: erzeugt den Datenschlüssel und packt ihn mit der PIN ein. */
export async function createVault(pin: string, iterations = PBKDF2_ITERATIONS): Promise<{ meta: VaultMeta; key: CryptoKey }> {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
  return { meta: await wrap(key, pin, iterations), key }
}

/** Tresor mit PIN öffnen. Wirft einen Fehler bei falscher PIN. */
export async function openVault(pin: string, meta: VaultMeta): Promise<CryptoKey> {
  const kek = await deriveKek(pin, fromB64(meta.salt), meta.iterations)
  return crypto.subtle.unwrapKey(
    'raw',
    fromB64(meta.wrappedKey),
    kek,
    { name: 'AES-GCM', iv: fromB64(meta.wrapIv) },
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  )
}

/** PIN ändern: nur der Datenschlüssel wird neu eingepackt. */
export function rewrapVault(key: CryptoKey, newPin: string, iterations = PBKDF2_ITERATIONS): Promise<VaultMeta> {
  return wrap(key, newPin, iterations)
}

export async function seal(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = random(12)
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)))
  return { iv: toB64(iv), ct: toB64(ct) }
}

export async function unseal<T>(key: CryptoKey, s: Sealed): Promise<T> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(s.iv) }, key, fromB64(s.ct))
  return JSON.parse(dec.decode(pt)) as T
}

/** Schlüssel direkt aus einem Passwort (für die Sync-Datei, damit alle Geräte sie öffnen können). */
export async function deriveDataKey(password: string, salt: string, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(salt), iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export const newSalt = () => toB64(random(16))
