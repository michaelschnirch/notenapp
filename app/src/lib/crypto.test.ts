import { describe, expect, it } from 'vitest'
import { createVault, openVault, rewrapVault, seal, unseal } from './crypto'
import { normalizeData } from './files'

const IT = 1000 // wenige Runden, damit der Test schnell ist

describe('Verschlüsselung', () => {
  it('verschlüsselt und entschlüsselt mit der richtigen PIN', async () => {
    const { meta, key } = await createVault('1234', IT)
    const s = await seal(key, { note: 'Müller 12 Punkte' })
    expect(s.ct).not.toContain('Müller')
    const k2 = await openVault('1234', meta)
    expect(await unseal(k2, s)).toEqual({ note: 'Müller 12 Punkte' })
  })
  it('lehnt eine falsche PIN ab', async () => {
    const { meta } = await createVault('1234', IT)
    await expect(openVault('9999', meta)).rejects.toThrow()
  })
  it('behält die Daten beim PIN-Wechsel', async () => {
    const { key } = await createVault('1234', IT)
    const s = await seal(key, [1, 2, 3])
    const meta2 = await rewrapVault(key, '567890', IT)
    await expect(openVault('1234', meta2)).rejects.toThrow()
    expect(await unseal(await openVault('567890', meta2), s)).toEqual([1, 2, 3])
  })
})

describe('Import', () => {
  it('lehnt fremde Dateien ab und ergänzt fehlende Felder', () => {
    expect(normalizeData({ foo: 1 })).toBeNull()
    const d = normalizeData({ version: 1, courses: [{ id: 'x', students: [], assessments: [] }] })
    expect(d?.courses[0].studentNotes).toEqual({})
    expect(d?.settings.colorCoding).toBe(true)
  })
  it('wirft ungültige Noten und Felder heraus', () => {
    const d = normalizeData({
      version: 1,
      courses: [{ id: 'x', students: [{ id: 'a', lastName: 'A' }, null], assessments: [], system: 'quatsch',
        grades: { k: { a: { points: 99 }, b: { points: 7 } } }, overrides: { a: { points: -1 } } }],
    })!
    expect(d.courses[0].students).toEqual([{ id: 'a', lastName: 'A', firstName: '' }])
    expect(d.courses[0].system).toBe('punkte')
    expect(d.courses[0].grades.k).toEqual({ b: { points: 7 } })
    expect(d.courses[0].overrides).toEqual({})
    expect(d.courses[0].gradingKey).toHaveLength(16)
  })
})
