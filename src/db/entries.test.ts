import { beforeEach, describe, expect, it } from 'vitest'
import { addEntry, countEntries, deleteEntry, listEntriesForMonth, updateEntry } from './entries'
import { getMeta } from './meta'
import { LedgerDB, seedIfFirstLaunch } from './schema'
import { listCategories } from './categories'
import type { EntryInput } from '../domain/entryDraft'

let n = 0
let db: LedgerDB
let foodId: string

beforeEach(async () => {
  db = new LedgerDB(`test-entries-${++n}`)
  await seedIfFirstLaunch(db)
  foodId = (await listCategories(db)).find((c) => c.name === 'อาหาร')!.id
})

const input = (over: Partial<EntryInput> = {}): EntryInput => ({
  kind: 'expense',
  amountMinor: 1250,
  currency: 'EUR',
  categoryId: foodId,
  date: '2027-01-15',
  ...over,
})

describe('addEntry', () => {
  it('stores the Entry with id and timestamps, and sets meta.lastCurrency', async () => {
    const e = await addEntry(input({ currency: 'THB', note: 'ก๋วยเตี๋ยว' }), db, () => 5000)
    expect(e).toMatchObject({ amountMinor: 1250, currency: 'THB', date: '2027-01-15', note: 'ก๋วยเตี๋ยว', createdAt: 5000, updatedAt: 5000 })
    expect(typeof e.id).toBe('string')
    expect(await db.entries.get(e.id)).toEqual(e)
    expect((await getMeta(db))!.lastCurrency).toBe('THB')
    expect(await countEntries(db)).toBe(1)
  })

  it('lastCurrency follows the most recent save', async () => {
    await addEntry(input({ currency: 'THB' }), db, () => 1)
    await addEntry(input({ currency: 'EUR' }), db, () => 2)
    expect((await getMeta(db))!.lastCurrency).toBe('EUR')
  })
})

describe('listEntriesForMonth', () => {
  it('returns only Entries dated within the Month, inclusive of first and last day', async () => {
    await addEntry(input({ date: '2026-12-31' }), db, () => 1)
    await addEntry(input({ date: '2027-01-01' }), db, () => 2)
    await addEntry(input({ date: '2027-01-31' }), db, () => 3)
    await addEntry(input({ date: '2027-02-01' }), db, () => 4)
    const jan = await listEntriesForMonth('2027-01', db)
    expect(jan.map((e) => e.date).sort()).toEqual(['2027-01-01', '2027-01-31'])
    expect((await listEntriesForMonth('2026-12', db)).map((e) => e.date)).toEqual(['2026-12-31'])
  })
})

describe('updateEntry', () => {
  it('changes fields, keeps id and createdAt, bumps updatedAt', async () => {
    const e = await addEntry(input({ note: 'x' }), db, () => 100)
    const u = await updateEntry(e.id, input({ amountMinor: 999, note: undefined, currency: 'THB' }), db, () => 200)
    expect(u).toEqual({ ...e, amountMinor: 999, currency: 'THB', updatedAt: 200, note: undefined })
    const stored = await db.entries.get(e.id)
    expect(stored!.createdAt).toBe(100)
    expect(stored!.updatedAt).toBe(200)
    expect('note' in stored!).toBe(false)
    expect((await getMeta(db))!.lastCurrency).toBe('THB')
  })

  it('rejects an unknown id without writing', async () => {
    await expect(updateEntry('missing', input(), db)).rejects.toThrow()
    expect(await countEntries(db)).toBe(0)
  })
})

describe('deleteEntry', () => {
  it('removes only that Entry', async () => {
    const a = await addEntry(input(), db, () => 1)
    const b = await addEntry(input(), db, () => 2)
    await deleteEntry(a.id, db)
    expect((await db.entries.toArray()).map((e) => e.id)).toEqual([b.id])
  })
})
