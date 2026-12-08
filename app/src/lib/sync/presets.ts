// Vorschläge für typische WebDAV-Speicher (Issue 2), damit man die WebDAV-Adresse nicht selbst kennen muss.

export type ProviderId = 'iserv' | 'nextcloud' | 'andere'

export interface Provider {
  id: ProviderId
  label: string
  /** Beschriftung des Adressfelds */
  hostLabel: string
  hostPlaceholder: string
  userPlaceholder: string
  /** Erklärung hinter dem ⓘ beim Adressfeld */
  hostHelp: string
  userHelp: string
}

export const PROVIDERS: Provider[] = [
  {
    id: 'iserv',
    label: 'IServ',
    hostLabel: 'Adresse deines IServ',
    hostPlaceholder: 'meine-schule.de',
    userPlaceholder: 'vorname.nachname',
    hostHelp:
      'Die Adresse, mit der du IServ im Browser öffnest, ohne „https://“, z. B. „meine-schule.de“. Die App verbindet sich dann mit „https://webdav.meine-schule.de“.',
    userHelp: 'Dein IServ-Account, meist „vorname.nachname“ (wie bei der Anmeldung in IServ, ohne @…). Passwort: dein IServ-Passwort.',
  },
  {
    id: 'nextcloud',
    label: 'Nextcloud',
    hostLabel: 'Adresse deiner Nextcloud',
    hostPlaceholder: 'cloud.meine-schule.de',
    userPlaceholder: 'Benutzername',
    hostHelp:
      'Die Adresse, mit der du Nextcloud im Browser öffnest, z. B. „cloud.meine-schule.de“. Den genauen WebDAV-Pfad findest du in Nextcloud unter Dateien → Dateieinstellungen (unten links) → WebDAV.',
    userHelp:
      'Dein Nextcloud-Benutzername. Bei Anmeldung mit Zwei-Faktor brauchst du ein App-Passwort: Nextcloud → Einstellungen → Sicherheit → „Neues App-Passwort erstellen“.',
  },
  {
    id: 'andere',
    label: 'Anderer WebDAV-Speicher',
    hostLabel: 'WebDAV-Adresse',
    hostPlaceholder: 'https://speicher.example.de/webdav',
    userPlaceholder: 'Benutzername',
    hostHelp: 'Die vollständige WebDAV-Adresse deines Speichers, beginnend mit „https://“. Dein Anbieter nennt sie meist in der Hilfe unter „WebDAV“ oder „Netzlaufwerk verbinden“.',
    userHelp: 'Der Benutzername für deinen Speicher.',
  },
]

/** Bereinigt eine eingegebene Adresse: ohne https://, ohne Pfad und Schrägstriche am Ende. */
export function cleanHost(input: string): string {
  return input
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .toLowerCase()
}

/** Baut die WebDAV-Adresse aus Anbieter, Adresse und Benutzername. */
export function webdavUrl(provider: ProviderId, host: string, user: string): string {
  if (provider === 'andere') return host.trim()
  const h = cleanHost(host)
  if (!h) return ''
  if (provider === 'iserv') return `https://${h.startsWith('webdav.') ? h : 'webdav.' + h}`
  // Nextcloud: eigener Pfad, wenn schon eine vollständige WebDAV-Adresse eingefügt wurde
  if (/remote\.php\/(dav|webdav)/.test(host)) return host.trim().replace(/^(?!https?:\/\/)/i, 'https://')
  return `https://${h}/remote.php/dav/files/${encodeURIComponent(user.trim())}`
}
