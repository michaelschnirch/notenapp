// Schlanker WebDAV-Zugriff (iServ, Nextcloud, …) über HTTP.
// Im Browser kann der Server den Zugriff per CORS verbieten; in der App-Hülle (Tauri)
// wird später ein eigenes fetch ohne diese Sperre eingesetzt (setFetch).

export interface DavConfig {
  /** Adresse des WebDAV-Ordners, z. B. https://meine-schule.de/webdav/Files */
  url: string
  user: string
  password: string
}

type FetchFn = typeof fetch
let doFetch: FetchFn = (...args) => fetch(...args)
export const setFetch = (f: FetchFn) => {
  doFetch = f
}

export class DavError extends Error {
  constructor(
    public kind: 'netz' | 'anmeldung' | 'server' | 'konflikt',
    message: string,
    public status?: number,
  ) {
    super(message)
  }
}

const b64utf8 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)))

export function joinUrl(base: string, ...parts: string[]): string {
  return [base.replace(/\/+$/, ''), ...parts.map((p) => encodeURIComponent(p))].join('/')
}

async function request(cfg: DavConfig, method: string, url: string, init: RequestInit = {}): Promise<Response> {
  let res: Response
  try {
    res = await doFetch(url, {
      ...init,
      method,
      cache: 'no-store',
      headers: { Authorization: `Basic ${b64utf8(`${cfg.user}:${cfg.password}`)}`, ...(init.headers ?? {}) },
    })
  } catch {
    throw new DavError(
      'netz',
      'Der Speicher ist nicht erreichbar. Entweder fehlt das Internet, oder der Server erlaubt den Zugriff aus dem Browser nicht (in der App klappt das).',
    )
  }
  if (res.status === 401 || res.status === 403) throw new DavError('anmeldung', 'Benutzername oder Passwort stimmt nicht.', res.status)
  return res
}

export interface RemoteFile {
  text: string
  etag: string | null
}

/** Datei lesen. null, wenn es sie noch nicht gibt. */
export async function getFile(cfg: DavConfig, url: string): Promise<RemoteFile | null> {
  const res = await request(cfg, 'GET', url)
  if (res.status === 404) return null
  if (!res.ok) throw new DavError('server', `Der Server meldet Fehler ${res.status}.`, res.status)
  return { text: await res.text(), etag: res.headers.get('ETag') }
}

/**
 * Datei schreiben. Mit etag nur, wenn sie inzwischen niemand geändert hat (sonst Fehler "konflikt");
 * mit etag = null nur, wenn sie noch nicht existiert.
 */
export async function putFile(cfg: DavConfig, url: string, text: string, etag: string | null | undefined): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': 'application/octet-stream' }
  if (etag) headers['If-Match'] = etag
  else if (etag === null) headers['If-None-Match'] = '*'
  const res = await request(cfg, 'PUT', url, { body: text, headers })
  if (res.status === 412) throw new DavError('konflikt', 'Die Datei wurde gerade von einem anderen Gerät geändert.', 412)
  if (res.status === 404 || res.status === 409) throw new DavError('server', 'Ordner fehlt', res.status)
  if (!res.ok) throw new DavError('server', `Der Server meldet Fehler ${res.status}.`, res.status)
}

/** Ordner anlegen (wenn er schon existiert, ist das auch in Ordnung). */
export async function makeFolder(cfg: DavConfig, url: string): Promise<void> {
  const res = await request(cfg, 'MKCOL', url)
  if (res.ok || res.status === 405) return
  throw new DavError('server', `Ordner konnte nicht angelegt werden (Fehler ${res.status}).`, res.status)
}
