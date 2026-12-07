import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deleteCategory, listCategories } from '../../db/categories'
import { addEntry } from '../../db/entries'
import { db, seedIfFirstLaunch } from '../../db/schema'
import { CATEGORY_ICONS } from '../../domain/categoryIcons'
import { totalsByCurrency } from '../../domain/totals'
import { EntriesScreen } from '../entries/EntriesScreen'
import { CategorySection } from './CategorySection'

async function resetDb() {
  await Promise.all([db.entries.clear(), db.categories.clear(), db.meta.clear()])
  await seedIfFirstLaunch(db)
}

async function byName(name: string) {
  return (await listCategories(db)).find((c) => c.name === name)!
}

async function seedEntry(categoryName: string, amountMinor = 1250) {
  return addEntry(
    {
      kind: 'expense',
      amountMinor,
      currency: 'EUR',
      categoryId: (await byName(categoryName)).id,
      date: '2027-01-15',
    },
    db,
  )
}

const expenseRegion = () => screen.getByRole('region', { name: 'รายจ่าย' })
const incomeRegion = () => screen.getByRole('region', { name: 'รายรับ' })

/** Names of the visible rows in a region, in order (the leading emoji and trailing "แก้ไข" stripped). */
function rowNames(region: HTMLElement) {
  return within(region)
    .getAllByRole('button', { name: /แก้ไข$/ })
    .map((b) => (b.textContent ?? '').replace(/^\S+\s/, '').replace(/\s?แก้ไข$/, ''))
}

const editButton = (region: HTMLElement, name: string) =>
  within(region).getByRole('button', { name: new RegExp(`\\s${name} แก้ไข$`) })

async function renderSection() {
  const user = userEvent.setup()
  render(<CategorySection />)
  await screen.findByRole('region', { name: 'รายจ่าย' })
  return user
}

const editor = () => screen.getByRole('group', { name: 'ตัวแก้ไขหมวดหมู่' })

beforeEach(async () => {
  await resetDb()
})

describe('Category list', () => {
  it('lists visible Categories grouped by kind in order', async () => {
    await renderSection()
    expect(rowNames(incomeRegion())).toEqual(['เงินเดือน', 'ฟรีแลนซ์/งานเสริม', 'รายได้อื่น'])
    expect(rowNames(expenseRegion())).toHaveLength(11)
    expect(rowNames(expenseRegion())[0]).toBe('อาหาร')
    expect(rowNames(expenseRegion())[10]).toBe('อื่นๆ')
    expect(within(incomeRegion()).getByText('💼')).toBeTruthy()
  })

  it('shows no hidden section when nothing is hidden', async () => {
    await renderSection()
    expect(screen.queryByText(/หมวดหมู่ที่ซ่อนอยู่/)).toBeNull()
  })
})

describe('add', () => {
  it('adds a Category last in its kind with the chosen icon', async () => {
    const user = await renderSection()
    await user.click(within(incomeRegion()).getByRole('button', { name: 'เพิ่มหมวดหมู่' }))
    await user.type(within(editor()).getByLabelText('ชื่อ'), '  ขายของ ')
    await user.click(within(within(editor()).getByRole('group', { name: 'ไอคอน' })).getByRole('button', { name: '🎁' }))
    await user.click(within(editor()).getByRole('button', { name: 'บันทึก' }))
    await waitFor(() => expect(rowNames(incomeRegion())).toEqual(['เงินเดือน', 'ฟรีแลนซ์/งานเสริม', 'รายได้อื่น', 'ขายของ']))
    expect(screen.queryByRole('group', { name: 'ตัวแก้ไขหมวดหมู่' })).toBeNull()
    expect(await byName('ขายของ')).toMatchObject({ kind: 'income', icon: '🎁', hidden: false })
  })

  it('offers exactly the 30 pick-set icons', async () => {
    const user = await renderSection()
    await user.click(within(expenseRegion()).getByRole('button', { name: 'เพิ่มหมวดหมู่' }))
    const buttons = within(within(editor()).getByRole('group', { name: 'ไอคอน' })).getAllByRole('button')
    expect(buttons.map((b) => b.textContent)).toEqual([...CATEGORY_ICONS])
  })

  it('rejects an empty name and a missing icon with Thai messages', async () => {
    const user = await renderSection()
    await user.click(within(expenseRegion()).getByRole('button', { name: 'เพิ่มหมวดหมู่' }))
    await user.click(within(editor()).getByRole('button', { name: 'บันทึก' }))
    expect((await within(editor()).findByRole('alert')).textContent).toBe('ใส่ชื่อหมวดหมู่')
    await user.type(within(editor()).getByLabelText('ชื่อ'), 'กาแฟ')
    await user.click(within(editor()).getByRole('button', { name: 'บันทึก' }))
    expect((await within(editor()).findByRole('alert')).textContent).toBe('เลือกไอคอน')
    expect(await db.categories.count()).toBe(14)
  })

  it('rejects a duplicate name in the same kind (trimmed, case-insensitive) with a Thai message', async () => {
    const user = await renderSection()
    await user.click(within(expenseRegion()).getByRole('button', { name: 'เพิ่มหมวดหมู่' }))
    await user.type(within(editor()).getByLabelText('ชื่อ'), '  อาหาร ')
    await user.click(within(within(editor()).getByRole('group', { name: 'ไอคอน' })).getByRole('button', { name: '☕' }))
    await user.click(within(editor()).getByRole('button', { name: 'บันทึก' }))
    expect((await within(editor()).findByRole('alert')).textContent).toBe('มีหมวดหมู่ชื่อนี้อยู่แล้ว')
    expect(await db.categories.count()).toBe(14)
    // the editor stays open so the name can be fixed
    expect((within(editor()).getByLabelText('ชื่อ') as HTMLInputElement).value).toBe('  อาหาร ')
  })

  it('cancel closes the editor without saving', async () => {
    const user = await renderSection()
    await user.click(within(expenseRegion()).getByRole('button', { name: 'เพิ่มหมวดหมู่' }))
    await user.type(within(editor()).getByLabelText('ชื่อ'), 'กาแฟ')
    await user.click(within(editor()).getByRole('button', { name: 'ยกเลิก' }))
    expect(screen.queryByRole('group', { name: 'ตัวแก้ไขหมวดหมู่' })).toBeNull()
    expect(await db.categories.count()).toBe(14)
  })
})

describe('rename', () => {
  it('renames a Category and keeps its place', async () => {
    const user = await renderSection()
    await user.click(editButton(expenseRegion(), 'อาหาร'))
    const name = within(editor()).getByLabelText('ชื่อ') as HTMLInputElement
    expect(name.value).toBe('อาหาร')
    await user.clear(name)
    await user.type(name, 'ข้าวปลา')
    await user.click(within(editor()).getByRole('button', { name: 'บันทึก' }))
    await waitFor(() => expect(rowNames(expenseRegion())[0]).toBe('ข้าวปลา'))
    expect(await byName('ข้าวปลา')).toMatchObject({ icon: '🍜', kind: 'expense' })
  })

  it('rejects renaming onto an existing name of the same kind', async () => {
    const user = await renderSection()
    await user.click(editButton(expenseRegion(), 'สุขภาพ'))
    const name = within(editor()).getByLabelText('ชื่อ')
    await user.clear(name)
    await user.type(name, 'เดินทาง')
    await user.click(within(editor()).getByRole('button', { name: 'บันทึก' }))
    expect((await within(editor()).findByRole('alert')).textContent).toBe('มีหมวดหมู่ชื่อนี้อยู่แล้ว')
    expect(await byName('สุขภาพ')).toBeTruthy()
  })
})

describe('change icon', () => {
  it('changes the icon, marks the current one as pressed', async () => {
    const user = await renderSection()
    await user.click(editButton(expenseRegion(), 'สุขภาพ'))
    const group = within(editor()).getByRole('group', { name: 'ไอคอน' })
    expect(within(group).getByRole('button', { name: '💊' }).getAttribute('aria-pressed')).toBe('true')
    await user.click(within(group).getByRole('button', { name: '🏋️' }))
    expect(within(group).getByRole('button', { name: '🏋️' }).getAttribute('aria-pressed')).toBe('true')
    await user.click(within(editor()).getByRole('button', { name: 'บันทึก' }))
    await waitFor(async () => expect((await byName('สุขภาพ')).icon).toBe('🏋️'))
    expect(within(expenseRegion()).getByText('🏋️')).toBeTruthy()
  })
})

describe('reorder', () => {
  it('moves a Category up and down', async () => {
    const user = await renderSection()
    await user.click(within(incomeRegion()).getByRole('button', { name: 'เลื่อนขึ้น ฟรีแลนซ์/งานเสริม' }))
    await waitFor(() => expect(rowNames(incomeRegion())).toEqual(['ฟรีแลนซ์/งานเสริม', 'เงินเดือน', 'รายได้อื่น']))
    await user.click(within(incomeRegion()).getByRole('button', { name: 'เลื่อนลง เงินเดือน' }))
    await waitFor(() => expect(rowNames(incomeRegion())).toEqual(['ฟรีแลนซ์/งานเสริม', 'รายได้อื่น', 'เงินเดือน']))
  })

  it('disables up on the first and down on the last row of a kind', async () => {
    await renderSection()
    const up = within(incomeRegion()).getByRole('button', { name: 'เลื่อนขึ้น เงินเดือน' }) as HTMLButtonElement
    const down = within(incomeRegion()).getByRole('button', { name: 'เลื่อนลง รายได้อื่น' }) as HTMLButtonElement
    expect(up.disabled).toBe(true)
    expect(down.disabled).toBe(true)
  })
})

describe('delete', () => {
  it('asks first; cancelling changes nothing', async () => {
    const user = await renderSection()
    await user.click(editButton(expenseRegion(), 'บันเทิง'))
    await user.click(within(editor()).getByRole('button', { name: 'ลบหมวดหมู่' }))
    const confirm = screen.getByRole('alertdialog', { name: 'ยืนยันการลบหมวดหมู่' })
    await user.click(within(confirm).getByRole('button', { name: 'ยกเลิก' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(await byName('บันเทิง')).toBeTruthy()
  })

  it('removes an unused Category outright after confirming', async () => {
    const user = await renderSection()
    await user.click(editButton(expenseRegion(), 'บันเทิง'))
    await user.click(within(editor()).getByRole('button', { name: 'ลบหมวดหมู่' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'ยืนยันการลบหมวดหมู่' })
    expect(confirm.textContent).toContain('ลบ')
    await user.click(within(confirm).getByRole('button', { name: 'ลบ' }))
    await waitFor(() => expect(rowNames(expenseRegion())).not.toContain('บันเทิง'))
    expect((await listCategories(db)).some((c) => c.name === 'บันเทิง')).toBe(false)
    expect(screen.queryByText(/หมวดหมู่ที่ซ่อนอยู่/)).toBeNull()
  })

  it('hides a used Category: rows and totals unchanged, gone from the Entry form, listed under hidden', async () => {
    const e1 = await seedEntry('บันเทิง', 1250)
    const e2 = await seedEntry('บันเทิง', 5000)
    const totalsBefore = totalsByCurrency(await db.entries.toArray())

    const user = await renderSection()
    await user.click(editButton(expenseRegion(), 'บันเทิง'))
    await user.click(within(editor()).getByRole('button', { name: 'ลบหมวดหมู่' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'ยืนยันการลบหมวดหมู่' })
    expect(confirm.textContent).toContain('ซ่อน')
    await user.click(within(confirm).getByRole('button', { name: 'ซ่อน' }))

    await waitFor(() => expect(rowNames(expenseRegion())).not.toContain('บันเทิง'))
    const cat = await byName('บันเทิง')
    expect(cat.hidden).toBe(true)
    expect(await db.entries.toArray()).toEqual(expect.arrayContaining([e1, e2]))
    expect(totalsByCurrency(await db.entries.toArray())).toEqual(totalsBefore)
    expect(screen.getByText('หมวดหมู่ที่ซ่อนอยู่ (1)')).toBeTruthy()
  })

  it('a hidden Category is no longer offered in the Entry form but its Entries still show it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2027, 0, 15, 12, 0))
    try {
      await seedEntry('บันเทิง')
      expect(await deleteCategory((await byName('บันเทิง')).id, db)).toBe('hidden')

      const user = userEvent.setup()
      render(<EntriesScreen />)
      const list = await screen.findByRole('region', { name: 'รายการของเดือน' })
      await within(list).findByText('บันเทิง')
      await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
      const dialog = screen.getByRole('dialog')
      const grid = within(dialog).getByRole('group', { name: 'หมวดหมู่' })
      expect(within(grid).queryByRole('button', { name: 'บันเทิง' })).toBeNull()
      expect(within(grid).getByRole('button', { name: 'อาหาร' })).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('unhide', () => {
  afterEach(() => vi.useRealTimers())

  it('lists hidden Categories in a collapsed section and shows one again', async () => {
    await seedEntry('บันเทิง')
    await deleteCategory((await byName('บันเทิง')).id, db)

    const user = await renderSection()
    const summary = await screen.findByText('หมวดหมู่ที่ซ่อนอยู่ (1)')
    const details = summary.closest('details') as HTMLDetailsElement
    expect(details.open).toBe(false)
    await user.click(summary)
    expect(details.open).toBe(true)

    await user.click(within(details).getByRole('button', { name: 'แสดงอีกครั้ง บันเทิง' }))
    await waitFor(() => expect(rowNames(expenseRegion())).toContain('บันเทิง'))
    expect((await byName('บันเทิง')).hidden).toBe(false)
    expect(screen.queryByText(/หมวดหมู่ที่ซ่อนอยู่/)).toBeNull()
    // back in its original place (between ช้อปปิ้ง and ส่งเงินครอบครัว)
    const names = rowNames(expenseRegion())
    expect(names.indexOf('บันเทิง')).toBe(names.indexOf('ช้อปปิ้ง') + 1)
  })
})
