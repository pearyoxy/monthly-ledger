import type { Currency, Kind } from '../db/schema'

/** Display order. Totals are always per Currency and never added across Currencies (ADR-0002). */
export const CURRENCIES: readonly Currency[] = ['EUR', 'THB']

export interface CurrencyTotals {
  currency: Currency
  /** Minor units. */
  income: number
  expense: number
  /** income - expense; may be negative. */
  balance: number
}

type Summable = { kind: Kind; currency: Currency; amountMinor: number }

/** Totals for exactly one Currency; Entries in other Currencies are ignored. Zeros when none. */
export function totalsForCurrency(entries: readonly Summable[], currency: Currency): CurrencyTotals {
  let income = 0
  let expense = 0
  for (const e of entries) {
    if (e.currency !== currency) continue
    if (e.kind === 'income') income += e.amountMinor
    else expense += e.amountMinor
  }
  return { currency, income, expense, balance: income - expense }
}

/** One totals object for each Currency that has at least one Entry (EUR first, then THB). */
export function totalsByCurrency(entries: readonly Summable[]): CurrencyTotals[] {
  return CURRENCIES.filter((c) => entries.some((e) => e.currency === c)).map((c) => totalsForCurrency(entries, c))
}
