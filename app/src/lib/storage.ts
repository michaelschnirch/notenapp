import { get, set } from 'idb-keyval'
import type { AppData } from './model'

// Lokale Speicherung im Browser-/App-Speicher (IndexedDB).
// Hinweis: Die Verschlüsselung (T3) kommt in einem eigenen Schritt und setzt hier an.
const KEY = 'notenapp-data'

export async function loadData(): Promise<AppData | null> {
  try {
    const d = (await get(KEY)) as AppData | undefined
    return d ?? null
  } catch {
    return null
  }
}

export async function saveData(d: AppData): Promise<void> {
  await set(KEY, d)
}
