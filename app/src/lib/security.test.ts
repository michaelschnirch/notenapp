import { describe, expect, it } from 'vitest'
import { lockoutMs, weakPin } from './security'

describe('PIN-Schutz', () => {
  it('lässt zwei Fehlversuche ohne Wartezeit zu und verlängert dann', () => {
    expect(lockoutMs(2)).toBe(0)
    expect(lockoutMs(3)).toBe(30_000)
    expect(lockoutMs(4)).toBe(60_000)
    expect(lockoutMs(20)).toBe(15 * 60_000)
  })
  it('erkennt leicht zu erratende PINs', () => {
    expect(weakPin('1111')).toBe(true)
    expect(weakPin('1234')).toBe(true)
    expect(weakPin('654321')).toBe(true)
    expect(weakPin('2580')).toBe(true)
    expect(weakPin('739164')).toBe(false)
  })
})
