// Entsperren per Face ID / Touch ID / Windows Hello (T3).
// Die PIN liegt dann im Schlüsselbund des Geräts und wird nur nach erfolgreicher Biometrie herausgegeben.
import { isApp } from './platform'

const DOMAIN = 'io.github.michaelschnirch.notenapp'
const NAME = 'pin'
const FLAG = 'notenapp-biometry'

export type BioKind = 'Face ID' | 'Touch ID' | 'Windows Hello' | 'Fingerabdruck'

/** Welche Biometrie gibt es auf diesem Gerät? null = keine (oder Browser). */
export async function biometryKind(): Promise<BioKind | null> {
  if (!isApp()) return null
  try {
    const { checkStatus } = await import('@choochmeque/tauri-plugin-biometry-api')
    const s = await checkStatus()
    if (!s.isAvailable) return null
    return s.biometryType === 2 ? 'Face ID' : s.biometryType === 1 ? 'Touch ID' : s.biometryType === 4 ? 'Windows Hello' : 'Fingerabdruck'
  } catch {
    return null
  }
}

export const biometryEnabled = () => localStorage.getItem(FLAG) === '1'

export async function enableBiometry(pin: string): Promise<boolean> {
  try {
    const { setData } = await import('@choochmeque/tauri-plugin-biometry-api')
    await setData({ domain: DOMAIN, name: NAME, data: pin })
    localStorage.setItem(FLAG, '1')
    return true
  } catch {
    return false
  }
}

export async function disableBiometry() {
  localStorage.removeItem(FLAG)
  try {
    const { removeData } = await import('@choochmeque/tauri-plugin-biometry-api')
    await removeData({ domain: DOMAIN, name: NAME })
  } catch {
    /* schon entfernt */
  }
}

/** Fragt Face ID & Co. ab und gibt die gespeicherte PIN zurück (oder null). */
export async function pinFromBiometry(): Promise<string | null> {
  if (!biometryEnabled()) return null
  try {
    const { getData } = await import('@choochmeque/tauri-plugin-biometry-api')
    const r = await getData({ domain: DOMAIN, name: NAME, reason: 'Notenapp entsperren' })
    return r.data ?? null
  } catch {
    return null
  }
}
