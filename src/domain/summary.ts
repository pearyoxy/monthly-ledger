import type { Category, Currency, Entry } from '../db/schema'
import { addMonths, type MonthKey } from './dates'
import { totalsForCurrency } from './totals'

/** Shown when an Entry's Category row is missing (same fallback as the Entries tab). */
export const MISSING_CATEGORY = { name: 'ไม่พบหมวดหมู่', icon: '❔' } as const

/** Number of Months in the Income-vs-Expense chart, ending at the selected Month. */
export const SERIES_MONTHS = 6

/**
 * Whole-number percentages of `values` that sum to exactly 100 (largest remainder).
 * A tiny share can come out as 0; the UI shows that as "<1%". All zeros -> all 0.
 */
export function percentages(values: readonly number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0)
  if (total <= 0) return values.map(() => 0)
  const exact = values.map((v) => (v * 100) / total)
  const result = exact.map((x) => Math.floor(x))
  let left = 100 - result.reduce((a, b) => a + b, 0)
  const order = exact
    .map((x, i) => ({ i, rem: x - Math.floor(x) }))
    .sort((a, b) => b.rem - a.rem || a.i - b.i)
  for (const { i } of order) {
    if (left <= 0) break
    result[i] += 1
    left -= 1
  }
  return result
}

export interface BreakdownRow {
  categoryId: string
  name: string
  icon: string
  /** Minor units, in the single Currency asked for. */
  amountMinor: number
  /** Whole percent of that Currency's total Expense; rows sum to 100. */
  percent: number
}

/**
 * Expense of one Currency grouped by Category, largest first. Hidden Categories
 * are included (hiding only affects new Entries). Other Currencies and Income are ignored.
 */
export function expenseBreakdown(
  entries: readonly Entry[],
  categories: readonly Category[],
  currency: Currency,
): BreakdownRow[] {
  const sums = new Map<string, number>()
  for (const e of entries) {
    if (e.kind !== 'expense' || e.currency !== currency) continue
    sums.set(e.categoryId, (sums.get(e.categoryId) ?? 0) + e.amountMinor)
  }
  const byId = new Map(categories.map((c) => [c.id, c]))
  const rows = [...sums.entries()]
    .map(([categoryId, amountMinor]) => {
      const c = byId.get(categoryId)
      return {
        categoryId,
        name: c?.name ?? MISSING_CATEGORY.name,
        icon: c?.icon ?? MISSING_CATEGORY.icon,
        amountMinor,
      }
    })
    .sort((a, b) => b.amountMinor - a.amountMinor || (a.categoryId < b.categoryId ? -1 : 1))
  const pct = percentages(rows.map((r) => r.amountMinor))
  return rows.map((r, i) => ({ ...r, percent: pct[i] }))
}

export interface MonthPoint {
  month: MonthKey
  /** Minor units, single Currency. */
  income: number
  expense: number
}

/** The `count` Months ending at `endMonth` (oldest first), Income and Expense of one Currency each. */
export function monthSeries(
  entries: readonly Entry[],
  currency: Currency,
  endMonth: MonthKey,
  count: number = SERIES_MONTHS,
): MonthPoint[] {
  const points: MonthPoint[] = []
  for (let k = count - 1; k >= 0; k--) {
    const month = addMonths(endMonth, -k)
    const t = totalsForCurrency(
      entries.filter((e) => e.date.slice(0, 7) === month),
      currency,
    )
    points.push({ month, income: t.income, expense: t.expense })
  }
  return points
}

/** "ม.ค." — short Thai month name only; no year, no era. */
export function monthShortLabel(month: MonthKey): string {
  const [y, m] = month.split('-').map(Number)
  const part = new Intl.DateTimeFormat('th-TH-u-ca-gregory', { month: 'short' })
    .formatToParts(new Date(y, m - 1, 1))
    .find((p) => p.type === 'month')
  return part?.value ?? String(m)
}
