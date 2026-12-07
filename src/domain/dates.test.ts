import { describe, expect, it } from 'vitest'
import {
  addMonths,
  currentMonth,
  dayHeading,
  formatDateGregorian,
  isValidDateString,
  monthLabel,
  monthOf,
  monthRange,
  todayLocal,
} from './dates'

describe('todayLocal / currentMonth', () => {
  it('uses local date parts', () => {
    expect(todayLocal(new Date(2027, 0, 1, 0, 30))).toBe('2027-01-01')
    expect(todayLocal(new Date(2026, 11, 31, 23, 59, 59))).toBe('2026-12-31')
    expect(todayLocal(new Date(2028, 1, 29, 12, 0))).toBe('2028-02-29')
  })

  it('zero-pads month and day', () => {
    expect(todayLocal(new Date(2027, 2, 5, 9, 0))).toBe('2027-03-05')
  })

  it('currentMonth is the YYYY-MM of the local date', () => {
    expect(currentMonth(new Date(2027, 0, 1, 0, 30))).toBe('2027-01')
    expect(currentMonth(new Date(2026, 11, 31, 23, 59))).toBe('2026-12')
  })
})

describe('Month helpers', () => {
  it('monthOf takes the YYYY-MM prefix', () => {
    expect(monthOf('2027-01-15')).toBe('2027-01')
  })

  it('addMonths wraps across year boundaries', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(addMonths('2027-01', 12)).toBe('2028-01')
    expect(addMonths('2027-03', -15)).toBe('2025-12')
    expect(addMonths('2027-05', 0)).toBe('2027-05')
  })

  it('monthRange is [first day, first day of next Month)', () => {
    expect(monthRange('2027-01')).toEqual({ from: '2027-01-01', toExclusive: '2027-02-01' })
    expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', toExclusive: '2027-01-01' })
  })

  it('labels Months in Thai with Gregorian (ค.ศ.) years', () => {
    expect(monthLabel('2027-01')).toBe('มกราคม 2027')
    expect(monthLabel('2026-12')).toBe('ธันวาคม 2026')
    expect(monthLabel('2027-03')).toBe('มีนาคม 2027')
    expect(monthLabel('2027-01')).not.toContain('2570')
  })
})

describe('date display', () => {
  it('formats a local date with a Gregorian year', () => {
    expect(formatDateGregorian('2027-01-01')).toBe('1 มกราคม 2027')
    expect(formatDateGregorian('2026-12-07')).toBe('7 ธันวาคม 2026')
  })

  it('day heading has weekday, day and month', () => {
    expect(dayHeading('2026-12-07')).toBe('วันจันทร์ 7 ธันวาคม')
    expect(dayHeading('2027-01-01')).toBe('วันศุกร์ 1 มกราคม')
  })
})

describe('isValidDateString', () => {
  it('accepts real calendar dates only', () => {
    expect(isValidDateString('2027-01-31')).toBe(true)
    expect(isValidDateString('2028-02-29')).toBe(true)
    expect(isValidDateString('2027-02-29')).toBe(false)
    expect(isValidDateString('2027-13-01')).toBe(false)
    expect(isValidDateString('2027-1-1')).toBe(false)
    expect(isValidDateString('')).toBe(false)
    expect(isValidDateString('2027-01-01T00:00')).toBe(false)
  })
})
