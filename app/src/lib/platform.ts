// Läuft die Oberfläche in der App-Hülle (Tauri) oder im Browser?
export const isApp = (): boolean => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

/** In der App: WebDAV über das eingebaute HTTP der Hülle (keine CORS-Sperre). */
export async function setupPlatform() {
  if (!isApp()) return
  const { fetch: appFetch } = await import('@tauri-apps/plugin-http')
  const { setFetch } = await import('./sync/webdav')
  setFetch(appFetch as typeof fetch)
}
