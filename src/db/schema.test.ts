import { beforeEach, describe, expect, it } from 'vitest'
import { DB_NAME, DEFAULT_CATEGORIES, LedgerDB, seedIfFirstLaunch, db as appDb } from './schema'
import { getMeta } from './meta'
import { listCategories } from './categories'
import { countEntries } from './entries'

let n = 0
function freshDb() {
  return new LedgerDB(`test-ledger-${++n}`)
}

describe('database', () => {
  it('uses the exact IndexedDB name monthly-ledger for the app database', () => {
    expect(DB_NAME).toBe('monthly-ledger')
    expect(appDb.name).toBe('monthly-ledger')
  })

  it('has entries, categories and meta tables', () => {
    const db = freshDb()
    expect(db.tables.map((t) => t.name).sort()).toEqual(['categories', 'entries', 'meta'])
  })
})

describe('default category seeding', () => {
  let db: LedgerDB
  beforeEach(() => {
    db = freshDb()
  })

  it('fresh DB contains exactly the default categories in the specified order', async () => {
    await seedIfFirstLaunch(db)
    const cats = await listCategories(db)
    expect(cats.map((c) => [c.kind, c.icon, c.name])).toEqual([
      ['income', '💼', 'เงินเดือน'],
      ['income', '💻', 'ฟรีแลนซ์/งานเสริม'],
      ['income', '💰', 'รายได้อื่น'],
      ['expense', '🍜', 'อาหาร'],
      ['expense', '🛒', 'ของใช้/ซูเปอร์มาร์เก็ต'],
      ['expense', '🏠', 'ที่พัก/ค่าเช่า'],
      ['expense', '💡', 'บิล/ค่าน้ำไฟเน็ต'],
      ['expense', '🚆', 'เดินทาง'],
      ['expense', '💊', 'สุขภาพ'],
      ['expense', '🛍️', 'ช้อปปิ้ง'],
      ['expense', '🎬', 'บันเทิง'],
      ['expense', '👨‍👩‍👧', 'ส่งเงินครอบครัว'],
      ['expense', '🏦', 'ค่าธรรมเนียม'],
      ['expense', '📦', 'อื่นๆ'],
    ])
    expect(cats).toHaveLength(DEFAULT_CATEGORIES.length)
    expect(cats.every((c) => c.hidden === false)).toBe(true)
    expect(cats.map((c) => c.order)).toEqual(cats.map((_, i) => i))
    expect(new Set(cats.map((c) => c.id)).size).toBe(cats.length)
  })

  it('creates meta with firstUseAt and persisted=false, and no entries', async () => {
    const before = Date.now()
    await seedIfFirstLaunch(db)
    const meta = await getMeta(db)
    expect(meta).toBeDefined()
    expect(meta!.firstUseAt).toBeGreaterThanOrEqual(before)
    expect(meta!.persisted).toBe(false)
    expect(await countEntries(db)).toBe(0)
  })

  it('sets firstUseAt exactly once and is idempotent across reloads', async () => {
    const first = await seedIfFirstLaunch(db, () => 1000)
    expect(first).toBe(true)
    const catsBefore = await listCategories(db)

    // "reload": new connection to the same database, later clock
    const reloaded = new LedgerDB(db.name)
    const second = await seedIfFirstLaunch(reloaded, () => 999999)
    expect(second).toBe(false)

    expect((await getMeta(reloaded))!.firstUseAt).toBe(1000)
    expect(await listCategories(reloaded)).toEqual(catsBefore)
  })

  it('is safe when called concurrently (e.g. React StrictMode double effect)', async () => {
    await Promise.all([seedIfFirstLaunch(db), seedIfFirstLaunch(db), seedIfFirstLaunch(db)])
    expect(await db.categories.count()).toBe(DEFAULT_CATEGORIES.length)
    expect(await db.meta.count()).toBe(1)
  })
})
