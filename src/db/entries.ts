import type { LedgerDB } from './schema'
import { db } from './schema'

export function countEntries(database: LedgerDB = db): Promise<number> {
  return database.entries.count()
}
