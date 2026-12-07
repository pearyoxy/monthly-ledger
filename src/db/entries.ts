import { monthRange, type MonthKey } from '../domain/dates'
import type { EntryInput } from '../domain/entryDraft'
import { META_ID, db, type Entry, type LedgerDB } from './schema'

export function countEntries(database: LedgerDB = db): Promise<number> {
  return database.entries.count()
}

/** Entries dated within the Month (local dates, string-compared), in no particular order. */
export function listEntriesForMonth(month: MonthKey, database: LedgerDB = db): Promise<Entry[]> {
  const { from, toExclusive } = monthRange(month)
  return database.entries.where('date').between(from, toExclusive, true, false).toArray()
}

function toEntryFields(input: EntryInput): Omit<Entry, 'id' | 'createdAt' | 'updatedAt'> {
  const { note, ...rest } = input
  return note !== undefined && note !== '' ? { ...rest, note } : rest
}

/** Saves a new Entry and records its Currency as `meta.lastCurrency`, in one transaction. */
export function addEntry(input: EntryInput, database: LedgerDB = db, now: () => number = Date.now): Promise<Entry> {
  return database.transaction('rw', database.entries, database.meta, async () => {
    const t = now()
    const entry: Entry = { ...toEntryFields(input), id: crypto.randomUUID(), createdAt: t, updatedAt: t }
    await database.entries.add(entry)
    await database.meta.update(META_ID, { lastCurrency: entry.currency })
    return entry
  })
}

/**
 * Replaces the editable fields of an existing Entry (id and createdAt kept,
 * updatedAt bumped). Saving counts as "most recently saved", so
 * `meta.lastCurrency` follows it too.
 */
export function updateEntry(
  id: string,
  input: EntryInput,
  database: LedgerDB = db,
  now: () => number = Date.now,
): Promise<Entry> {
  return database.transaction('rw', database.entries, database.meta, async () => {
    const existing = await database.entries.get(id)
    if (!existing) throw new Error(`Entry not found: ${id}`)
    const entry: Entry = { ...toEntryFields(input), id, createdAt: existing.createdAt, updatedAt: now() }
    await database.entries.put(entry)
    await database.meta.update(META_ID, { lastCurrency: entry.currency })
    return entry
  })
}

export function deleteEntry(id: string, database: LedgerDB = db): Promise<void> {
  return database.entries.delete(id)
}
