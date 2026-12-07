import { addMonths, monthRange, type MonthKey } from '../domain/dates'
import { db, type Entry, type LedgerDB } from './schema'

/** Entries dated within the `count` Months ending at `endMonth` (inclusive), in no particular order. */
export function listEntriesForWindow(endMonth: MonthKey, count: number, database: LedgerDB = db): Promise<Entry[]> {
  const from = monthRange(addMonths(endMonth, -(count - 1))).from
  const toExclusive = monthRange(endMonth).toExclusive
  return database.entries.where('date').between(from, toExclusive, true, false).toArray()
}
