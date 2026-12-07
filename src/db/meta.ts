import { META_ID, db, seedIfFirstLaunch, type LedgerDB, type Meta } from './schema'

export function getMeta(database: LedgerDB = db): Promise<Meta | undefined> {
  return database.meta.get(META_ID)
}

export interface PersistableStorage {
  persist(): Promise<boolean>
  persisted(): Promise<boolean>
}

/**
 * Standalone startup persistence handling (research §2):
 * - never in a browser tab (the installed app is the only place data lives);
 * - navigator.storage.persist() is requested once, ever (meta.persistRequested);
 * - persisted() is re-checked and stored on every standalone startup.
 * The grant is heuristic, so the returned booleans are stored, never assumed.
 */
export async function initPersistence(
  database: LedgerDB,
  opts: { standalone: boolean; storage: PersistableStorage | undefined },
): Promise<void> {
  const { standalone, storage } = opts
  if (!standalone || !storage) return

  const meta = await database.meta.get(META_ID)
  if (!meta) return

  let persisted = false
  try {
    if (!meta.persistRequested) {
      persisted = await storage.persist()
      await database.meta.update(META_ID, { persistRequested: true, persisted })
      return
    }
    persisted = await storage.persisted()
  } catch {
    // persist()/persisted() can reject; leave the stored value as a safe false
    persisted = false
  }
  await database.meta.update(META_ID, { persisted })
}

/** Everything that must happen once per app launch, before the UI relies on the DB. */
export async function startup(
  standalone: boolean,
  database: LedgerDB = db,
  storage: PersistableStorage | undefined = typeof navigator !== 'undefined' ? navigator.storage : undefined,
): Promise<void> {
  await seedIfFirstLaunch(database)
  await initPersistence(database, { standalone, storage })
}
