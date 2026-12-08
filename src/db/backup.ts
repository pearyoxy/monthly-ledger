import type { Backup } from '../domain/backup'
import { META_ID, db, type Category, type Entry, type LedgerDB, type Meta } from './schema'

export interface LedgerSnapshot {
  entries: Entry[]
  categories: Category[]
  meta: Meta | undefined
}

/**
 * All data, read in one read-only transaction so the three tables are
 * consistent with each other. The UI keeps this live (useLiveQuery) so the
 * Backup / CSV tap handler can build its file synchronously.
 */
export function readLedgerSnapshot(database: LedgerDB = db): Promise<LedgerSnapshot> {
  return database.transaction('r', database.entries, database.categories, database.meta, async () => ({
    entries: await database.entries.toArray(),
    categories: await database.categories.toArray(),
    meta: await database.meta.get(META_ID),
  }))
}

/**
 * Replaces all data with a validated Backup in ONE transaction over entries,
 * categories and meta: if any step fails, IndexedDB rolls the whole
 * transaction back and the previous data stays exactly as it was.
 *
 * Meta rule: firstUseAt and lastCurrency come from the file, lastBackupAt is
 * the file's exportedAt; persisted and persistRequested (this device's state)
 * are kept as they are.
 */
export function restoreBackup(backup: Backup, database: LedgerDB = db): Promise<void> {
  return database.transaction('rw', database.entries, database.categories, database.meta, async () => {
    const current = await database.meta.get(META_ID)
    await database.entries.clear()
    await database.categories.clear()
    await database.entries.bulkAdd(backup.entries)
    await database.categories.bulkAdd(backup.categories)

    const meta: Meta = {
      id: META_ID,
      firstUseAt: backup.meta.firstUseAt,
      lastBackupAt: backup.exportedAt,
      persisted: current?.persisted ?? false,
    }
    if (backup.meta.lastCurrency !== undefined) meta.lastCurrency = backup.meta.lastCurrency
    if (current?.persistRequested !== undefined) meta.persistRequested = current.persistRequested
    await database.meta.put(meta)
  })
}

/** Records a successful Backup. Only lastBackupAt changes. */
export async function markBackedUp(at: number, database: LedgerDB = db): Promise<void> {
  await database.meta.update(META_ID, { lastBackupAt: at })
}
