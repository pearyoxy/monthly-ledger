import { describe, expect, it } from 'vitest'
import { addMonths, currentMonth, todayLocal } from './dates'

/**
 * Run via `npm run test:tz` (TZ=Asia/Bangkok and TZ=Europe/Lisbon). Without a
 * TZ env var the zone-specific cases are skipped.
 */
const tz = process.env.TZ
const actualZone = Intl.DateTimeFormat().resolvedOptions().timeZone

describe('process time zone', () => {
  it.skipIf(!tz)('is the zone requested through TZ', () => {
    expect(actualZone).toBe(tz)
  })
})

describe.skipIf(tz !== 'Asia/Bangkok')('todayLocal in Asia/Bangkok (UTC+7)', () => {
  it('is the local day at 00:30 (toISOString would give the previous day)', () => {
    const now = new Date(2027, 0, 1, 0, 30) // 2026-12-31T17:30:00Z
    expect(now.toISOString().slice(0, 10)).toBe('2026-12-31')
    expect(todayLocal(now)).toBe('2027-01-01')
    expect(currentMonth(now)).toBe('2027-01')
  })

  it('maps a fixed UTC instant to the Bangkok date', () => {
    expect(todayLocal(new Date('2026-12-31T17:30:00Z'))).toBe('2027-01-01')
    expect(todayLocal(new Date('2027-01-01T16:59:59Z'))).toBe('2027-01-01')
    expect(todayLocal(new Date('2027-01-01T17:00:00Z'))).toBe('2027-01-02')
  })

  it('Month arithmetic is unaffected by the zone', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
  })
})

describe.skipIf(tz !== 'Europe/Lisbon')('todayLocal in Europe/Lisbon (UTC+0 winter, UTC+1 summer)', () => {
  it('is the local day at 00:30 in winter', () => {
    const now = new Date(2027, 0, 1, 0, 30)
    expect(todayLocal(now)).toBe('2027-01-01')
  })

  it('is the local day at 00:30 in summer (toISOString would give the previous day)', () => {
    const now = new Date(2027, 5, 15, 0, 30) // 2027-06-14T23:30:00Z
    expect(now.toISOString().slice(0, 10)).toBe('2027-06-14')
    expect(todayLocal(now)).toBe('2027-06-15')
    expect(currentMonth(new Date(2027, 6, 1, 0, 30))).toBe('2027-07')
  })

  it('maps fixed UTC instants to the Lisbon date', () => {
    expect(todayLocal(new Date('2027-06-14T23:30:00Z'))).toBe('2027-06-15')
    expect(todayLocal(new Date('2027-01-01T23:59:59Z'))).toBe('2027-01-01')
  })
})
