import { beforeEach, describe, expect, it } from 'vitest'
import { createBackup, parseBackup, serializeBackup, type Backup } from '../domain/backup'
import { markBackedUp, readLedgerSnapshot, restoreBackup } from './backup'
import { addCategory, deleteCategory, listCategories, updateCategory } from './categories'
import { addEntry, deleteEntry } from './entries'
import { getMeta } from './meta'
import { LedgerDB, META_ID, seedIfFirstLaunch, type Category, type Entry } from './schema'

let n = 0
const fresh = async (firstUseAt: number) => {
  const database = new LedgerDB(`test-backup-${++n}`)
  await seedIfFirstLaunch(database, () => firstUseAt)
  return database
}

const byId = <T extends { id: string }>(rows: T[]) => [...rows].sort((a, b) => (a.id < b.id ? -1 : 1))

async function dump(database: LedgerDB) {
  return {
    entries: byId(await database.entries.toArray()),
    categories: byId(await database.categories.toArray()),
    meta: await database.meta.toArray(),
  }
}

/** A realistic phone: default + custom Categories, one hidden, Entries in both Currencies. */
async function seedPhone(): Promise<LedgerDB> {
  const database = await fresh(1_700_000_000_000)
  const cats = await listCategories(database)
  const id = (name: string) => cats.find((c) => c.name === name)!.id
  let t = 1_800_000_000_000
  const clock = () => (t += 1000)
  await addEntry({ kind: 'expense', amountMinor: 1250, currency: 'EUR', categoryId: id('อาหาร'), date: '2027-01-15', note: 'กาแฟ, "ร้านใหม่"\nสาขา 2' }, database, clock)
  await addEntry({ kind: 'income', amountMinor: 5_000_000, currency: 'THB', categoryId: id('เงินเดือน'), date: '2027-01-31' }, database, clock)
  await addEntry({ kind: 'expense', amountMinor: 3999, currency: 'EUR', categoryId: id('บันเทิง'), date: '2027-02-01' }, database, clock)
  const custom = await addCategory({ kind: 'expense', name: 'สัตว์เลี้ยง', icon: '🐾' }, database)
  if (!custom.ok) throw new Error('seed')
  await addEntry({ kind: 'expense', amountMinor: 1, currency: 'THB', categoryId: custom.category.id, date: '2028-02-29' }, database, clock)
  await updateCategory(id('อาหาร'), { name: 'อาหารและเครื่องดื่ม', icon: '☕' }, database)
  expect(await deleteCategory(id('บันเทิง'), database)).toBe('hidden')
  await database.meta.update(META_ID, { lastBackupAt: 1_750_000_000_000, persisted: true, persistRequested: true })
  return database
}

async function backupOf(database: LedgerDB, exportedAt: number): Promise<{ backup: Backup; text: string }> {
  const snap = await readLedgerSnapshot(database)
  const backup = createBackup({ entries: snap.entries, categories: snap.categories, meta: snap.meta! }, exportedAt)
  return { backup, text: serializeBackup(backup) }
}

/** The fixtures are dated early 2027, so parse as of just after them. */
const PARSE_NOW = 1_800_001_000_000

function parsed(text: string): Backup {
  const r = parseBackup(text, PARSE_NOW)
  if (!r.ok) throw new Error(`unexpected reject: ${r.detail}`)
  return r.backup
}

let phone: LedgerDB
beforeEach(async () => {
  phone = await seedPhone()
})

describe('readLedgerSnapshot', () => {
  it('reads every Entry, every Category (hidden too) and the meta row', async () => {
    const snap = await readLedgerSnapshot(phone)
    expect(snap.entries).toHaveLength(4)
    expect(snap.categories).toHaveLength(15)
    expect(snap.categories.filter((c) => c.hidden)).toHaveLength(1)
    expect(snap.meta?.firstUseAt).toBe(1_700_000_000_000)
  })
})

describe('round trip: seed -> Backup -> wipe -> Restore', () => {
  it('same phone, data changed after the Backup: entries and categories deep-equal the original (ids included)', async () => {
    const before = await dump(phone)
    const { text } = await backupOf(phone, 1_800_000_500_000)

    // wipe / diverge: delete an Entry, add one, rename a Category, change lastCurrency
    await deleteEntry(before.entries[0].id, phone)
    const anyCat = before.categories.find((c) => c.kind === 'expense' && !c.hidden)!
    await addEntry({ kind: 'expense', amountMinor: 77, currency: 'EUR', categoryId: anyCat.id, date: '2027-03-01' }, phone)
    await updateCategory(anyCat.id, { name: 'ชื่อใหม่' }, phone)
    await phone.entries.clear()
    await phone.categories.clear()

    await restoreBackup(parsed(text), phone)
    const after = await dump(phone)
    expect(after.entries).toEqual(before.entries)
    expect(after.categories).toEqual(before.categories)
  })

  it('new phone (fresh install with its own default Categories): exact data, no leftover defaults', async () => {
    const before = await dump(phone)
    const { text } = await backupOf(phone, 1_800_000_500_000)
    const newPhone = await fresh(1_900_000_000_000)
    await restoreBackup(parsed(text), newPhone)
    const after = await dump(newPhone)
    expect(after.entries).toEqual(before.entries)
    expect(after.categories).toEqual(before.categories)
  })

  it('meta follows the Restore rule: lastCurrency and firstUseAt from the file, lastBackupAt = exportedAt, device fields untouched', async () => {
    const { text } = await backupOf(phone, 1_800_000_500_000)
    const newPhone = await fresh(1_900_000_000_000)
    await newPhone.meta.update(META_ID, { lastCurrency: 'EUR', lastBackupAt: 1_950_000_000_000, persisted: false, persistRequested: true })

    await restoreBackup(parsed(text), newPhone)
    expect(await getMeta(newPhone)).toEqual({
      id: META_ID,
      firstUseAt: 1_700_000_000_000, // from the file
      lastCurrency: 'THB', // from the file (last saved Entry on the old phone)
      lastBackupAt: 1_800_000_500_000, // the file's exportedAt
      persisted: false, // this device's value, never from the file
      persistRequested: true, // this device's value
    })
  })

  it('persisted = true and a missing persistRequested are also left as they are', async () => {
    const { text } = await backupOf(phone, 5)
    const target = await fresh(9)
    await target.meta.update(META_ID, { persisted: true })
    await restoreBackup(parsed(text), target)
    const m = (await getMeta(target))!
    expect(m.persisted).toBe(true)
    expect('persistRequested' in m).toBe(false)
  })

  it('a file without lastCurrency clears this device lastCurrency', async () => {
    await phone.meta.update(META_ID, { lastCurrency: undefined })
    const { text } = await backupOf(phone, 5)
    const target = await fresh(9)
    await target.meta.update(META_ID, { lastCurrency: 'THB' })
    await restoreBackup(parsed(text), target)
    expect('lastCurrency' in (await getMeta(target))!).toBe(false)
  })

  it('restoring a Backup without Entries leaves no Entries and exactly the file\'s Categories', async () => {
    const snap = await readLedgerSnapshot(phone)
    const kept = snap.categories.slice(0, 2)
    const empty = createBackup({ entries: [], categories: kept, meta: { firstUseAt: 3 } }, 4)
    await restoreBackup(parsed(serializeBackup(empty)), phone)
    expect(await phone.entries.count()).toBe(0)
    expect(byId(await phone.categories.toArray())).toEqual(byId(kept))
    expect((await getMeta(phone))!.firstUseAt).toBe(3)
  })
})

describe('Restore is atomic', () => {
  it('a failure while inserting Entries (after the wipe) leaves the old data intact', async () => {
    const before = await dump(phone)
    const { backup } = await backupOf(phone, 5)
    const target = await fresh(9)
    const targetBefore = await dump(target)
    // Bypasses validation on purpose: duplicate ids make bulkAdd throw midway.
    const broken: Backup = { ...backup, entries: [...backup.entries, { ...backup.entries[0] }] }
    await expect(restoreBackup(broken, target)).rejects.toThrow()
    expect(await dump(target)).toEqual(targetBefore)
    expect(await dump(phone)).toEqual(before)
  })

  it('a failure on the third Category (Entries already replaced in the transaction) leaves the old data intact', async () => {
    const { backup } = await backupOf(phone, 5)
    const target = await fresh(9)
    await addEntry(
      { kind: 'expense', amountMinor: 500, currency: 'EUR', categoryId: (await listCategories(target))[5].id, date: '2027-05-05' },
      target,
    )
    const targetBefore = await dump(target)
    let creating = 0
    const hook = function () {
      if (++creating === 3) throw new Error('injected failure')
    }
    target.categories.hook('creating', hook)
    try {
      await expect(restoreBackup(backup, target)).rejects.toThrow('injected failure')
    } finally {
      target.categories.hook('creating').unsubscribe(hook)
    }
    expect(creating).toBe(3)
    expect(await dump(target)).toEqual(targetBefore)
  })

  it('a failure writing meta (last step) leaves the old data intact', async () => {
    const { backup } = await backupOf(phone, 5)
    const target = await fresh(9)
    const targetBefore = await dump(target)
    const hook = function () {
      throw new Error('meta write failed')
    }
    target.meta.hook('creating', hook)
    target.meta.hook('updating', hook)
    try {
      await expect(restoreBackup(backup, target)).rejects.toThrow('meta write failed')
    } finally {
      target.meta.hook('creating').unsubscribe(hook)
      target.meta.hook('updating').unsubscribe(hook)
    }
    expect(await dump(target)).toEqual(targetBefore)
  })
})

describe('markBackedUp', () => {
  it('sets only lastBackupAt', async () => {
    const before = (await getMeta(phone))!
    await markBackedUp(1_999_000_000_000, phone)
    expect(await getMeta(phone)).toEqual({ ...before, lastBackupAt: 1_999_000_000_000 })
  })
})

describe('types used by the round trip', () => {
  it('Entry and Category rows carry no unknown fields after Restore', async () => {
    const { text } = await backupOf(phone, 5)
    const target = await fresh(9)
    await restoreBackup(parsed(text), target)
    const entryKeys = new Set<keyof Entry>(['id', 'kind', 'amountMinor', 'currency', 'categoryId', 'date', 'note', 'createdAt', 'updatedAt'])
    const catKeys = new Set<keyof Category>(['id', 'kind', 'name', 'icon', 'hidden', 'order'])
    for (const e of await target.entries.toArray()) for (const k of Object.keys(e)) expect(entryKeys.has(k as keyof Entry)).toBe(true)
    for (const c of await target.categories.toArray()) for (const k of Object.keys(c)) expect(catKeys.has(k as keyof Category)).toBe(true)
  })
})
