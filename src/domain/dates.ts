/**
 * Local-date helpers. A local date is a `YYYY-MM-DD` string built from local
 * date parts; it is never derived from toISOString() (wrong between 00:00 and
 * 07:00 in Bangkok) and never shifted by a timezone conversion.
 * A Month is a `YYYY-MM` string.
 */

export type MonthKey = string

const pad2 = (n: number) => String(n).padStart(2, '0')

export function todayLocal(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

export function currentMonth(now: Date = new Date()): MonthKey {
  return todayLocal(now).slice(0, 7)
}

export function monthOf(date: string): MonthKey {
  return date.slice(0, 7)
}

function parseMonth(month: MonthKey): { y: number; m: number } {
  const [y, m] = month.split('-').map(Number)
  return { y, m }
}

export function addMonths(month: MonthKey, delta: number): MonthKey {
  const { y, m } = parseMonth(month)
  const index = y * 12 + (m - 1) + delta
  return `${String(Math.floor(index / 12)).padStart(4, '0')}-${pad2((index % 12) + 1)}`
}

/** Half-open date range of a Month: `from <= date < toExclusive` (string comparison works for YYYY-MM-DD). */
export function monthRange(month: MonthKey): { from: string; toExclusive: string } {
  return { from: `${month}-01`, toExclusive: `${addMonths(month, 1)}-01` }
}

export function isValidDateString(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const dt = new Date(y, mo - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d
}

function localDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// `th-TH-u-ca-gregory` keeps Thai names but Gregorian (ค.ศ.) years; plain th-TH gives พ.ศ.
const THAI_GREGORIAN = 'th-TH-u-ca-gregory'

function parts(d: Date, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {}
  for (const p of new Intl.DateTimeFormat(THAI_GREGORIAN, options).formatToParts(d)) {
    if (p.type !== 'literal') out[p.type] = p.value
  }
  return out
}

/** "มกราคม 2027" */
export function monthLabel(month: MonthKey): string {
  const { y, m } = parseMonth(month)
  const p = parts(new Date(y, m - 1, 1), { month: 'long', year: 'numeric' })
  return `${p.month} ${p.year}`
}

/** "7 ธันวาคม 2026" — our own ค.ศ. display of a stored date. */
export function formatDateGregorian(date: string): string {
  const p = parts(localDate(date), { day: 'numeric', month: 'long', year: 'numeric' })
  return `${p.day} ${p.month} ${p.year}`
}

/** "วันจันทร์ 7 ธันวาคม" — heading of a day group. */
export function dayHeading(date: string): string {
  const p = parts(localDate(date), { weekday: 'long', day: 'numeric', month: 'long' })
  return `${p.weekday} ${p.day} ${p.month}`
}
