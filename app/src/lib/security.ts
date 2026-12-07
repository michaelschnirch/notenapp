// Schutz der PIN-Eingabe

/** Wartezeit nach falschen PINs: ab dem 3. Fehlversuch 30 s, dann immer länger (max. 15 min). */
export function lockoutMs(fails: number): number {
  if (fails < 3) return 0
  return Math.min(15 * 60_000, 30_000 * 2 ** (fails - 3))
}
/** Zu einfache PINs, vor denen gewarnt wird. */
export function weakPin(pin: string): boolean {
  if (/^(\d)\1+$/.test(pin)) return true
  const asc = '01234567890'
  const desc = '09876543210'
  return asc.includes(pin) || desc.includes(pin) || ['1212', '1122', '6969', '2580', '0852'].includes(pin)
}

