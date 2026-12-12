import { describe, expect, it } from 'vitest'
import { webdavUrl } from './presets'

describe('WebDAV-Vorschläge', () => {
  it('baut die IServ-Adresse', () => {
    expect(webdavUrl('iserv', 'meine-schule.de', 'a.b')).toBe('https://webdav.meine-schule.de')
    expect(webdavUrl('iserv', 'https://Meine-Schule.de/iserv/', 'a.b')).toBe('https://webdav.meine-schule.de')
    expect(webdavUrl('iserv', 'webdav.meine-schule.de', 'a.b')).toBe('https://webdav.meine-schule.de')
    expect(webdavUrl('iserv', '', 'a.b')).toBe('')
  })
  it('baut die Nextcloud-Adresse', () => {
    expect(webdavUrl('nextcloud', 'cloud.x.de', 'anna müller')).toBe('https://cloud.x.de/remote.php/dav/files/anna%20m%C3%BCller')
    expect(webdavUrl('nextcloud', 'https://cloud.x.de/remote.php/webdav/', 'anna')).toBe('https://cloud.x.de/remote.php/webdav/')
  })
  it('übernimmt andere Adressen unverändert', () => {
    expect(webdavUrl('andere', ' https://s.de/dav ', 'x')).toBe('https://s.de/dav')
  })
})
