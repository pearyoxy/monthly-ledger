import { beforeEach, describe, expect, it } from 'vitest'
import {
  addCategory,
  countEntriesInCategory,
  deleteCategory,
  listCategories,
  moveCategory,
  unhideCategory,
  updateCategory,
} from './categories'
import { addEntry } from './entries'
import { db, seedIfFirstLaunch } from './schema'

beforeEach(async () => {
  await Promise.all([db.entries.clear(), db.categories.clear(), db.meta.clear()])
  await seedIfFirstLaunch(db)
})

async function byName(name: string) {
  return (await listCategories(db)).find((c) => c.name === name)!
}

async function visibleNames(kind: 'income' | 'expense') {
  return (await listCategories(db)).filter((c) => c.kind === kind && !c.hidden).map((c) => c.name)
}

async function useCategory(name: string) {
  return addEntry(
    { kind: 'expense', amountMinor: 500, currency: 'EUR', categoryId: (await byName(name)).id, date: '2027-01-02' },
    db,
  )
}

describe('addCategory', () => {
  it('adds last in its kind with a trimmed name, unique order, not hidden', async () => {
    const r = await addCategory({ kind: 'income', name: '  ขายของ ', icon: '🎁' }, db)
    expect(r.ok).toBe(true)
    expect(await visibleNames('income')).toEqual(['เงินเดือน', 'ฟรีแลนซ์/งานเสริม', 'รายได้อื่น', 'ขายของ'])
    const all = await listCategories(db)
    expect(new Set(all.map((c) => c.order)).size).toBe(all.length)
    const added = await byName('ขายของ')
    expect(added).toMatchObject({ kind: 'income', icon: '🎁', hidden: false })
    expect(added.id).toBeTruthy()
  })

  it('adds to the end of the expense kind too', async () => {
    await addCategory({ kind: 'expense', name: 'กาแฟ', icon: '☕' }, db)
    const names = await visibleNames('expense')
    expect(names[names.length - 1]).toBe('กาแฟ')
    expect(names).toHaveLength(12)
  })

  it('rejects empty, duplicate (trim + case-insensitive) and off-set icons', async () => {
    expect(await addCategory({ kind: 'expense', name: '  ', icon: '☕' }, db)).toEqual({ ok: false, error: 'empty' })
    expect(await addCategory({ kind: 'expense', name: ' อาหาร ', icon: '☕' }, db)).toEqual({ ok: false, error: 'duplicate' })
    expect(await addCategory({ kind: 'expense', name: 'ok', icon: '🦄' }, db)).toEqual({ ok: false, error: 'badIcon' })
    expect(await db.categories.count()).toBe(14)
  })

  it('treats names case-insensitively and counts hidden ones', async () => {
    await addCategory({ kind: 'expense', name: 'Gym', icon: '🏋️' }, db)
    expect(await addCategory({ kind: 'expense', name: 'gYM', icon: '🏋️' }, db)).toEqual({ ok: false, error: 'duplicate' })
    await useCategory('Gym')
    await deleteCategory((await byName('Gym')).id, db)
    expect(await addCategory({ kind: 'expense', name: 'gym', icon: '🏋️' }, db)).toEqual({ ok: false, error: 'duplicate' })
  })

  it('allows the same name in the other kind', async () => {
    expect((await addCategory({ kind: 'income', name: 'อาหาร', icon: '🍜' }, db)).ok).toBe(true)
  })
})

describe('updateCategory', () => {
  it('renames (trimmed) and keeps icon, order and kind', async () => {
    const before = await byName('อาหาร')
    expect((await updateCategory(before.id, { name: ' อาหารเช้า ' }, db)).ok).toBe(true)
    const after = (await listCategories(db)).find((c) => c.id === before.id)!
    expect(after).toEqual({ ...before, name: 'อาหารเช้า' })
  })

  it('allows keeping the same name or only changing its case', async () => {
    const c = await byName('อาหาร')
    expect((await updateCategory(c.id, { name: 'อาหาร ' }, db)).ok).toBe(true)
    await addCategory({ kind: 'expense', name: 'Cafe', icon: '☕' }, db)
    const cafe = await byName('Cafe')
    expect((await updateCategory(cafe.id, { name: 'CAFE' }, db)).ok).toBe(true)
    expect((await byName('CAFE')).id).toBe(cafe.id)
  })

  it('rejects renaming onto another Category of the same kind', async () => {
    const c = await byName('สุขภาพ')
    expect(await updateCategory(c.id, { name: ' เดินทาง' }, db)).toEqual({ ok: false, error: 'duplicate' })
    expect((await byName('สุขภาพ')).id).toBe(c.id)
  })

  it('rejects an empty name', async () => {
    const c = await byName('สุขภาพ')
    expect(await updateCategory(c.id, { name: '' }, db)).toEqual({ ok: false, error: 'empty' })
  })

  it('changes the icon only, and only within the pick-set', async () => {
    const c = await byName('สุขภาพ')
    expect((await updateCategory(c.id, { icon: '🏋️' }, db)).ok).toBe(true)
    expect(await byName('สุขภาพ')).toEqual({ ...c, icon: '🏋️' })
    expect(await updateCategory(c.id, { icon: '🦄' }, db)).toEqual({ ok: false, error: 'badIcon' })
    expect((await byName('สุขภาพ')).icon).toBe('🏋️')
  })

  it('reports notFound for an unknown id', async () => {
    expect(await updateCategory('nope', { name: 'x' }, db)).toEqual({ ok: false, error: 'notFound' })
  })

  it('does not touch Entries', async () => {
    const e = await useCategory('อาหาร')
    await updateCategory(e.categoryId, { name: 'ข้าว', icon: '☕' }, db)
    expect(await db.entries.get(e.id)).toEqual(e)
  })
})

describe('moveCategory', () => {
  it('swaps with the neighbour within its kind', async () => {
    const c = await byName('ฟรีแลนซ์/งานเสริม')
    expect(await moveCategory(c.id, 'up', db)).toBe(true)
    expect(await visibleNames('income')).toEqual(['ฟรีแลนซ์/งานเสริม', 'เงินเดือน', 'รายได้อื่น'])
    expect(await moveCategory(c.id, 'down', db)).toBe(true)
    expect(await moveCategory(c.id, 'down', db)).toBe(true)
    expect(await visibleNames('income')).toEqual(['เงินเดือน', 'รายได้อื่น', 'ฟรีแลนซ์/งานเสริม'])
  })

  it('does nothing at the edges and never crosses kinds', async () => {
    const first = await byName('เงินเดือน')
    const last = await byName('อื่นๆ')
    const before = await listCategories(db)
    expect(await moveCategory(first.id, 'up', db)).toBe(false)
    expect(await moveCategory(last.id, 'down', db)).toBe(false)
    expect(await listCategories(db)).toEqual(before)
  })

  it('skips hidden Categories and keeps orders unique', async () => {
    await useCategory('สุขภาพ')
    await deleteCategory((await byName('สุขภาพ')).id, db) // used: hidden, sits between บิล/… and ช้อปปิ้ง
    const c = await byName('ช้อปปิ้ง')
    expect(await moveCategory(c.id, 'up', db)).toBe(true)
    const names = await visibleNames('expense')
    expect(names.indexOf('ช้อปปิ้ง')).toBe(names.indexOf('เดินทาง') - 1)
    const all = await listCategories(db)
    expect(new Set(all.map((x) => x.order)).size).toBe(all.length)
  })
})

describe('deleteCategory', () => {
  it('removes an unused Category outright', async () => {
    const c = await byName('บันเทิง')
    expect(await deleteCategory(c.id, db)).toBe('deleted')
    expect((await listCategories(db)).find((x) => x.id === c.id)).toBeUndefined()
  })

  it('hides a used Category and leaves its Entries untouched', async () => {
    const e = await useCategory('บันเทิง')
    expect(await countEntriesInCategory(e.categoryId, db)).toBe(1)
    expect(await deleteCategory(e.categoryId, db)).toBe('hidden')
    expect((await listCategories(db)).find((x) => x.id === e.categoryId)).toMatchObject({ hidden: true, name: 'บันเทิง' })
    expect(await db.entries.get(e.id)).toEqual(e)
  })

  it('returns notFound for an unknown id', async () => {
    expect(await deleteCategory('nope', db)).toBe('notFound')
  })
})

describe('unhideCategory', () => {
  it('shows a hidden Category again in its old position', async () => {
    const e = await useCategory('เดินทาง')
    const before = await visibleNames('expense')
    await deleteCategory(e.categoryId, db)
    expect(await visibleNames('expense')).not.toContain('เดินทาง')
    expect(await unhideCategory(e.categoryId, db)).toBe(true)
    expect(await visibleNames('expense')).toEqual(before)
  })

  it('returns false for an unknown id', async () => {
    expect(await unhideCategory('nope', db)).toBe(false)
  })
})
