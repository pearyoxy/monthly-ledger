import { describe, expect, it } from 'vitest'
import { totalsByCurrency, totalsForCurrency } from './totals'

const e = (kind: 'income' | 'expense', currency: 'EUR' | 'THB', amountMinor: number) => ({
  kind,
  currency,
  amountMinor,
})

describe('totalsByCurrency', () => {
  it('returns nothing for no Entries', () => {
    expect(totalsByCurrency([])).toEqual([])
  })

  it('computes Income, Expense and balance for one Currency', () => {
    expect(totalsByCurrency([e('income', 'EUR', 100000), e('expense', 'EUR', 25050), e('expense', 'EUR', 50)])).toEqual([
      { currency: 'EUR', income: 100000, expense: 25100, balance: 74900 },
    ])
  })

  it('never mixes Currencies: each Currency is its own total, EUR first', () => {
    const totals = totalsByCurrency([
      e('expense', 'THB', 35000),
      e('income', 'EUR', 200000),
      e('income', 'THB', 1000),
      e('expense', 'EUR', 500),
    ])
    expect(totals).toEqual([
      { currency: 'EUR', income: 200000, expense: 500, balance: 199500 },
      { currency: 'THB', income: 1000, expense: 35000, balance: -34000 },
    ])
  })

  it('omits a Currency that has no Entries', () => {
    expect(totalsByCurrency([e('expense', 'THB', 100)]).map((t) => t.currency)).toEqual(['THB'])
  })

  it('balance can be negative', () => {
    expect(totalsByCurrency([e('expense', 'EUR', 500)])[0].balance).toBe(-500)
  })
})

describe('totalsForCurrency', () => {
  it('ignores Entries of the other Currency and returns zeros when none', () => {
    const entries = [e('income', 'EUR', 900), e('expense', 'THB', 300)]
    expect(totalsForCurrency(entries, 'THB')).toEqual({ currency: 'THB', income: 0, expense: 300, balance: -300 })
    expect(totalsForCurrency([], 'EUR')).toEqual({ currency: 'EUR', income: 0, expense: 0, balance: 0 })
  })
})
