import { describe, expect, it } from 'vitest'
import { formatAmountInput, formatMoney, parseAmount } from './money'

describe('parseAmount', () => {
  it.each([
    ['12.5', 1250],
    ['12,50', 1250],
    ['12', 1200],
    ['0.05', 5],
    ['0,05', 5],
    ['1234.56', 123456],
    [' 12.50 ', 1250],
    ['12.', 1200],
    ['.5', 50],
    ['007.10', 710],
  ])('accepts %j as %i minor units', (input, minor) => {
    expect(parseAmount(input)).toEqual({ ok: true, minor })
  })

  it('rejects thousands separators', () => {
    expect(parseAmount('1,234.50')).toMatchObject({ ok: false })
    expect(parseAmount('1.234,50')).toMatchObject({ ok: false })
    expect(parseAmount('1 234')).toMatchObject({ ok: false })
  })

  it('rejects more than 2 decimals (both separators)', () => {
    expect(parseAmount('12.345')).toEqual({ ok: false, reason: 'decimals' })
    expect(parseAmount('12,345')).toEqual({ ok: false, reason: 'decimals' })
    expect(parseAmount('1,234')).toEqual({ ok: false, reason: 'decimals' })
  })

  it('rejects zero and negative values', () => {
    for (const s of ['0', '0.00', '0,0', '-5', '-0.01', '-1,50']) {
      expect(parseAmount(s)).toEqual({ ok: false, reason: 'nonPositive' })
    }
  })

  it('rejects empty, non-numeric and exponent input', () => {
    expect(parseAmount('')).toEqual({ ok: false, reason: 'empty' })
    expect(parseAmount('   ')).toEqual({ ok: false, reason: 'empty' })
    for (const s of ['abc', '1e3', '.', ',', '1..5', '1.2.3', '€5', '+5']) {
      expect(parseAmount(s)).toEqual({ ok: false, reason: 'format' })
    }
  })

  it('rejects values that do not fit a safe integer of minor units', () => {
    expect(parseAmount('99999999999999999')).toEqual({ ok: false, reason: 'tooLarge' })
  })
})

describe('formatMoney', () => {
  it('formats EUR and THB with thousands separators and 2 decimals', () => {
    expect(formatMoney(123456, 'EUR')).toBe('€1,234.56')
    expect(formatMoney(123456, 'THB')).toBe('฿1,234.56')
    expect(formatMoney(123456789, 'EUR')).toBe('€1,234,567.89')
    expect(formatMoney(100000000, 'THB')).toBe('฿1,000,000.00')
  })

  it('formats small and zero amounts', () => {
    expect(formatMoney(0, 'EUR')).toBe('€0.00')
    expect(formatMoney(5, 'EUR')).toBe('€0.05')
    expect(formatMoney(50, 'THB')).toBe('฿0.50')
  })

  it('puts the minus sign before the symbol', () => {
    expect(formatMoney(-500, 'EUR')).toBe('-€5.00')
    expect(formatMoney(-123456, 'THB')).toBe('-฿1,234.56')
    expect(formatMoney(-1, 'EUR')).toBe('-€0.01')
  })
})

describe('formatAmountInput', () => {
  it('renders minor units as a plain decimal that parseAmount accepts back', () => {
    expect(formatAmountInput(1250)).toBe('12.50')
    expect(formatAmountInput(5)).toBe('0.05')
    expect(formatAmountInput(123456)).toBe('1234.56')
    for (const m of [1, 99, 100, 123456, 9007199254740]) {
      expect(parseAmount(formatAmountInput(m))).toEqual({ ok: true, minor: m })
    }
  })
})
