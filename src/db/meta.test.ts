import { describe, expect, it, vi } from 'vitest'
import { LedgerDB, seedIfFirstLaunch } from './schema'
import { getMeta, initPersistence } from './meta'

let n = 0
async function seededDb() {
  const db = new LedgerDB(`test-meta-${++n}`)
  await seedIfFirstLaunch(db)
  return db
}

function storageMock(persistResult: boolean, persistedResult = persistResult) {
  return {
    persist: vi.fn().mockResolvedValue(persistResult),
    persisted: vi.fn().mockResolvedValue(persistedResult),
  }
}

describe('initPersistence', () => {
  it('does nothing when not standalone', async () => {
    const db = await seededDb()
    const storage = storageMock(true)
    await initPersistence(db, { standalone: false, storage })
    expect(storage.persist).not.toHaveBeenCalled()
    expect(storage.persisted).not.toHaveBeenCalled()
    expect((await getMeta(db))!.persisted).toBe(false)
  })

  it('calls persist() once in standalone mode and stores the result', async () => {
    const db = await seededDb()
    const storage = storageMock(true)
    await initPersistence(db, { standalone: true, storage })
    expect(storage.persist).toHaveBeenCalledTimes(1)
    expect((await getMeta(db))!.persisted).toBe(true)
  })

  it('stores false when persist() is denied', async () => {
    const db = await seededDb()
    await initPersistence(db, { standalone: true, storage: storageMock(false) })
    expect((await getMeta(db))!.persisted).toBe(false)
  })

  it('does not call persist() again on later startups but re-checks persisted()', async () => {
    const db = await seededDb()
    await initPersistence(db, { standalone: true, storage: storageMock(true) })

    const later = storageMock(true, false) // eviction of the persistent flag
    await initPersistence(db, { standalone: true, storage: later })
    expect(later.persist).not.toHaveBeenCalled()
    expect(later.persisted).toHaveBeenCalledTimes(1)
    expect((await getMeta(db))!.persisted).toBe(false)
  })

  it('tolerates a missing Storage API', async () => {
    const db = await seededDb()
    await initPersistence(db, { standalone: true, storage: undefined })
    expect((await getMeta(db))!.persisted).toBe(false)
  })

  it('tolerates persist() rejecting', async () => {
    const db = await seededDb()
    const storage = {
      persist: vi.fn().mockRejectedValue(new Error('nope')),
      persisted: vi.fn().mockResolvedValue(false),
    }
    await initPersistence(db, { standalone: true, storage })
    expect((await getMeta(db))!.persisted).toBe(false)
  })
})
