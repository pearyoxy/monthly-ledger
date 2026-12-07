import type { Currency } from '../db/schema'

export type AmountError = 'empty' | 'format' | 'decimals' | 'nonPositive' | 'tooLarge'

export type ParseResult = { ok: true; minor: number } | { ok: false; reason: AmountError }

/**
 * Parses what the owner typed into integer minor units (cents / satang).
 * Accepts `.` or `,` as the single decimal separator (iOS keypad in a
 * comma-decimal region shows only `,`). Rejects thousands separators, more
 * than 2 decimals, and values <= 0. No floating point is involved.
 */
export function parseAmount(input: string): ParseResult {
  const s = input.trim()
  if (s === '') return { ok: false, reason: 'empty' }
  if (s.startsWith('-')) return { ok: false, reason: 'nonPositive' }

  // digits, optionally followed by ONE separator and digits; at least one digit overall.
  const m = /^(\d*)(?:([.,])(\d*))?$/.exec(s)
  if (!m || (m[1] === '' && (m[3] ?? '') === '')) return { ok: false, reason: 'format' }

  const whole = m[1]
  const frac = m[3] ?? ''
  if (frac.length > 2) return { ok: false, reason: 'decimals' }

  const minor = Number(whole === '' ? '0' : whole) * 100 + Number(frac.padEnd(2, '0'))
  if (!Number.isSafeInteger(minor)) return { ok: false, reason: 'tooLarge' }
  if (minor <= 0) return { ok: false, reason: 'nonPositive' }
  return { ok: true, minor }
}

const SYMBOL: Record<Currency, string> = { EUR: '€', THB: '฿' }

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/** `€1,234.56`, `฿1,234.56`, `-€5.00`. Always 2 decimals, `.` decimal, `,` thousands. */
export function formatMoney(minor: number, currency: Currency): string {
  const abs = Math.abs(minor)
  const whole = Math.floor(abs / 100)
  const frac = String(abs % 100).padStart(2, '0')
  const sign = minor < 0 ? '-' : ''
  return `${sign}${SYMBOL[currency]}${groupThousands(String(whole))}.${frac}`
}

/** Plain decimal for the amount input when editing (`1234.56`, no grouping). */
export function formatAmountInput(minor: number): string {
  const whole = Math.floor(minor / 100)
  const frac = String(minor % 100).padStart(2, '0')
  return `${whole}.${frac}`
}
