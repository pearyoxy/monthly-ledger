import { describe, expect, it } from 'vitest'
import type { Category, Currency, Entry, Kind } from '../db/schema'
import { expenseBreakdown, monthSeries, monthShortLabel, percentages } from './summary'

const cat = (id: string, name: string, kind: Kind = 'expense', hidden = false): Category => ({
  id,
  kind,
  name,
  icon: '🍜',
  hidden,
  order: 0,
})

let n = 0
const entry = (over: Partial<Entry>): Entry => ({
  id: `e${n++}`,
  kind: 'expense',
  amountMinor: 100,
  currency: 'EUR',
  categoryId: 'food',
  date: '2027-01-10',
  createdAt: 0,
  updatedAt: 0,
  ...over,
})

const categories = [cat('food', 'อาหาร'), cat('rent', 'ที่พัก'), cat('old', 'เลิกใช้', 'expense', true), cat('pay', 'เงินเดือน', 'income')]

describe('percentages', () => {
  it('sums to exactly 100 using largest remainder', () => {
    const p = percentages([1, 1, 1])
    expect(p).toEqual([34, 33, 33])
    expect(p.reduce((a, b) => a + b, 0)).toBe(100)
  })
  it('is empty for no values and zeros for a zero total', () => {
    expect(percentages([])).toEqual([])
    expect(percentages([0, 0])).toEqual([0, 0])
  })
  it('keeps a tiny share at 0 (the UI shows it as <1%)', () => {
    expect(percentages([1, 9999])).toEqual([0, 100])
  })
})

describe('expenseBreakdown', () => {
  it('groups Expense by Category for one Currency, largest first, with shares', () => {
    const rows = expenseBreakdown(
      [
        entry({ categoryId: 'food', amountMinor: 3000 }),
        entry({ categoryId: 'food', amountMinor: 1000 }),
        entry({ categoryId: 'rent', amountMinor: 6000 }),
        entry({ kind: 'income', categoryId: 'pay', amountMinor: 99999 }),
      ],
      categories,
      'EUR',
    )
    expect(rows.map((r) => [r.categoryId, r.name, r.amountMinor, r.percent])).toEqual([
      ['rent', 'ที่พัก', 6000, 60],
      ['food', 'อาหาร', 4000, 40],
    ])
  })

  it('never mixes Currencies', () => {
    const entries = [
      entry({ currency: 'EUR', amountMinor: 1000 }),
      entry({ currency: 'THB', amountMinor: 555500 }),
      entry({ currency: 'THB', categoryId: 'rent', amountMinor: 100 }),
    ]
    const eur = expenseBreakdown(entries, categories, 'EUR')
    expect(eur).toHaveLength(1)
    expect(eur[0].amountMinor).toBe(1000)
    const thb = expenseBreakdown(entries, categories, 'THB')
    expect(thb.map((r) => r.amountMinor)).toEqual([555500, 100])
  })

  it('still lists a hidden Category that has Entries', () => {
    const rows = expenseBreakdown([entry({ categoryId: 'old', amountMinor: 500 })], categories, 'EUR')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ categoryId: 'old', name: 'เลิกใช้', icon: '🍜', amountMinor: 500, percent: 100 })
  })

  it('falls back for an Entry whose Category row is missing', () => {
    const rows = expenseBreakdown([entry({ categoryId: 'gone' })], categories, 'EUR')
    expect(rows[0]).toMatchObject({ categoryId: 'gone', name: 'ไม่พบหมวดหมู่', icon: '❔' })
  })

  it('is empty for a Month with no Entries or no Expense', () => {
    expect(expenseBreakdown([], categories, 'EUR')).toEqual([])
    expect(expenseBreakdown([entry({ kind: 'income', categoryId: 'pay' })], categories, 'EUR')).toEqual([])
  })

  it('breaks ties deterministically (amount desc, then category id)', () => {
    const rows = expenseBreakdown(
      [entry({ categoryId: 'rent', amountMinor: 100 }), entry({ categoryId: 'food', amountMinor: 100 })],
      categories,
      'EUR',
    )
    expect(rows.map((r) => r.categoryId)).toEqual(['food', 'rent'])
  })
})

describe('monthSeries', () => {
  const entries = [
    entry({ date: '2026-08-31', amountMinor: 100 }),
    entry({ date: '2026-09-01', amountMinor: 200 }),
    entry({ date: '2026-12-15', kind: 'income', categoryId: 'pay', amountMinor: 5000 }),
    entry({ date: '2026-12-20', amountMinor: 700 }),
    entry({ date: '2027-01-02', amountMinor: 900 }),
    entry({ date: '2027-02-01', amountMinor: 123456 }),
  ]

  it('returns the 6 Months ending at the selected Month, oldest first, across a year boundary', () => {
    const s = monthSeries(entries, 'EUR', '2027-01')
    expect(s.map((p) => p.month)).toEqual(['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01'])
    expect(s.map((p) => p.expense)).toEqual([100, 200, 0, 0, 700, 900])
    expect(s.map((p) => p.income)).toEqual([0, 0, 0, 0, 5000, 0])
  })

  it('has zero points for Months without Entries (all-empty window)', () => {
    const s = monthSeries([], 'THB', '2027-01')
    expect(s).toHaveLength(6)
    expect(s.every((p) => p.income === 0 && p.expense === 0)).toBe(true)
  })

  it('counts only the requested Currency', () => {
    const mixed = [
      entry({ date: '2027-01-02', currency: 'EUR', amountMinor: 100 }),
      entry({ date: '2027-01-03', currency: 'THB', amountMinor: 999900 }),
    ]
    const last = (c: Currency) => monthSeries(mixed, c, '2027-01').at(-1)!.expense
    expect(last('EUR')).toBe(100)
    expect(last('THB')).toBe(999900)
  })

  it('ignores Entries outside the window', () => {
    const s = monthSeries([entry({ date: '2026-07-31' }), entry({ date: '2027-02-01' })], 'EUR', '2027-01')
    expect(s.every((p) => p.expense === 0)).toBe(true)
  })
})

describe('monthShortLabel', () => {
  it('is short Thai with no year or era', () => {
    expect(monthShortLabel('2027-01')).toBe('ม.ค.')
    expect(monthShortLabel('2026-12')).toBe('ธ.ค.')
  })
})
