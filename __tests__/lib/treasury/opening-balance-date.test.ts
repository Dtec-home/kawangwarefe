/**
 * MP-11 F.11 — the opening-balance date must not move a day on each save.
 *
 * The backend stores the date the form sends ("2026-01-15") as Nairobi
 * midnight and returns it as a UTC datetime ("2026-01-14T21:00:00+00:00").
 * Slicing that string gave "2026-01-14", which the next save sent back.
 * Run with TZ=Africa/Nairobi (UTC+3) as well as UTC: both must pass.
 */
import { describe, it, expect } from 'vitest'
import { nairobiDateOf } from '@/lib/treasury/entry-dates'

describe('nairobiDateOf (F.11)', () => {
  it('keeps the calendar date of Nairobi midnight sent back in UTC', () => {
    expect(nairobiDateOf('2026-01-14T21:00:00+00:00')).toBe('2026-01-15')
    expect(nairobiDateOf('2026-01-14T21:00:00Z')).toBe('2026-01-15')
  })

  it('keeps the date when the server answers in Nairobi time', () => {
    expect(nairobiDateOf('2026-01-15T00:00:00+03:00')).toBe('2026-01-15')
  })

  it('round-trips: saving the shown date again gives the same date', () => {
    let shown = '2026-03-01'
    for (let save = 0; save < 3; save++) {
      // What the backend returns after storing `shown` as Nairobi midnight.
      const stored = new Date(`${shown}T00:00:00+03:00`).toISOString()
      shown = nairobiDateOf(stored)
    }
    expect(shown).toBe('2026-03-01')
  })

  it('passes a plain date through and blanks empty values', () => {
    expect(nairobiDateOf('2026-01-15')).toBe('2026-01-15')
    expect(nairobiDateOf(null)).toBe('')
    expect(nairobiDateOf('')).toBe('')
  })
})
