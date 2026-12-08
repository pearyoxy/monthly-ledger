import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addEntry } from '../../db/entries'
import { getMeta } from '../../db/meta'
import { db, seedIfFirstLaunch } from '../../db/schema'
import { EntriesScreen } from './EntriesScreen'

const NOW = new Date(2027, 0, 15, 12, 0) // Friday 2027-01-15, local

async function resetDb() {
  await Promise.all([db.entries.clear(), db.categories.clear(), db.meta.clear()])
  await seedIfFirstLaunch(db)
}

async function categoryId(name: string) {
  return (await db.categories.toArray()).find((c) => c.name === name)!.id
}

async function seedEntry(over: Partial<Parameters<typeof addEntry>[0]> = {}, createdAt = Date.now()) {
  return addEntry(
    {
      kind: 'expense',
      amountMinor: 1250,
      currency: 'EUR',
      categoryId: await categoryId('อาหาร'),
      date: '2027-01-15',
      ...over,
    },
    db,
    () => createdAt,
  )
}

const dialog = () => screen.getByRole('dialog', { hidden: true })
const sheet = () => within(dialog())
const list = () => screen.getByRole('region', { name: 'รายการของเดือน' })
const totals = () => screen.getByRole('region', { name: 'สรุปเดือน' })
const isOpen = () => !dialog().hasAttribute('inert')

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  await resetDb()
})

afterEach(() => {
  vi.useRealTimers()
})

async function renderScreen() {
  const user = userEvent.setup()
  render(<EntriesScreen />)
  await screen.findByRole('region', { name: 'รายการของเดือน' })
  return user
}

function resumeApp() {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

describe('Entries tab across midnight', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'visibilityState')
  })

  it('moves to the new current Month when resumed on 2027-01-01 after being opened on 2026-12-31', async () => {
    vi.setSystemTime(new Date(2026, 11, 31, 23, 50))
    await renderScreen()
    expect(screen.getByRole('heading', { name: 'ธันวาคม 2026' })).toBeTruthy()
    vi.setSystemTime(new Date(2027, 0, 1, 0, 10))
    resumeApp()
    expect(await screen.findByRole('heading', { name: 'มกราคม 2027' })).toBeTruthy()
  })

  it('does not move if the owner had navigated to another Month', async () => {
    vi.setSystemTime(new Date(2026, 11, 31, 23, 50))
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เดือนก่อนหน้า' }))
    vi.setSystemTime(new Date(2027, 0, 1, 0, 10))
    resumeApp()
    expect(screen.getByRole('heading', { name: 'พฤศจิกายน 2026' })).toBeTruthy()
  })

  it('the new Entry form defaults to the date when ＋ is tapped, not when the screen mounted', async () => {
    vi.setSystemTime(new Date(2026, 11, 31, 23, 50))
    const user = await renderScreen()
    vi.setSystemTime(new Date(2027, 0, 1, 0, 10)) // no visibility event at all
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    await user.keyboard('5')
    await user.click(sheet().getByRole('button', { name: 'อาหาร' }))
    await user.click(sheet().getByRole('button', { name: 'บันทึก' }))
    await waitFor(async () => expect(await db.entries.count()).toBe(1))
    expect((await db.entries.toArray())[0].date).toBe('2027-01-01')
  })
})

describe('Entries tab', () => {
  it('opens on the current Month with a Thai Gregorian label', async () => {
    await renderScreen()
    expect(screen.getByRole('heading', { name: 'มกราคม 2027' })).toBeTruthy()
  })

  it('shows the empty-Month text with a hint to tap ＋', async () => {
    await renderScreen()
    expect(within(list()).getByText('ยังไม่มีรายการในเดือนนี้')).toBeTruthy()
    expect(within(list()).getByText(/แตะ ＋/)).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'สรุปเดือน' })).toBeNull()
  })

  it('lists Entries grouped by day, newest day first, newest createdAt first within a day', async () => {
    await seedEntry({ date: '2027-01-14', note: 'เมื่อวาน' }, 10)
    await seedEntry({ date: '2027-01-15', note: 'เช้า' }, 20)
    await seedEntry({ date: '2027-01-15', note: 'เย็น' }, 30)
    await renderScreen()
    await within(list()).findByText('เย็น')
    const headings = within(list()).getAllByRole('heading', { level: 2 })
    expect(headings.map((h) => h.textContent)).toEqual(['วันศุกร์ 15 มกราคม', 'วันพฤหัสบดี 14 มกราคม'])
    const notes = within(list())
      .getAllByRole('button')
      .map((b) => b.textContent)
    expect(notes[0]).toContain('เย็น')
    expect(notes[1]).toContain('เช้า')
    expect(notes[2]).toContain('เมื่อวาน')
  })

  it('shows icon, name, note and signed amount for each Entry', async () => {
    await seedEntry({ note: 'ก๋วยเตี๋ยว', amountMinor: 123456, currency: 'THB' })
    await seedEntry({ kind: 'income', categoryId: await categoryId('เงินเดือน'), amountMinor: 500000 }, 5)
    await renderScreen()
    const row = await within(list()).findByRole('button', { name: /ก๋วยเตี๋ยว/ })
    expect(row.textContent).toContain('🍜')
    expect(row.textContent).toContain('อาหาร')
    expect(row.textContent).toContain('-฿1,234.56')
    const income = within(list()).getByRole('button', { name: /เงินเดือน/ })
    expect(income.textContent).toContain('+€5,000.00')
  })

  it('totals card: per Currency Income / Expense / balance, never mixed', async () => {
    await seedEntry({ kind: 'income', categoryId: await categoryId('เงินเดือน'), amountMinor: 200000 }, 1)
    await seedEntry({ amountMinor: 50000 }, 2)
    await seedEntry({ currency: 'THB', amountMinor: 35000 }, 3)
    await renderScreen()
    const eur = await within(totals()).findByRole('group', { name: 'EUR' })
    expect(within(eur).getByText('€2,000.00')).toBeTruthy()
    expect(within(eur).getByText('€500.00')).toBeTruthy()
    expect(within(eur).getByText('€1,500.00')).toBeTruthy()
    const thb = within(totals()).getByRole('group', { name: 'THB' })
    expect(within(thb).getByText('฿0.00')).toBeTruthy()
    expect(within(thb).getByText('฿350.00')).toBeTruthy()
    expect(within(thb).getByText('-฿350.00')).toBeTruthy()
    expect(eur.textContent).not.toContain('฿')
    expect(thb.textContent).not.toContain('€')
  })

  it('totals card only lists Currencies that have Entries in the Month', async () => {
    await seedEntry({ currency: 'THB' })
    await renderScreen()
    await within(totals()).findByRole('group', { name: 'THB' })
    expect(within(totals()).queryByRole('group', { name: 'EUR' })).toBeNull()
  })

  it('navigates to previous and next Months with the arrows', async () => {
    await seedEntry({ date: '2026-12-31', note: 'ปีเก่า' })
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เดือนก่อนหน้า' }))
    expect(screen.getByRole('heading', { name: 'ธันวาคม 2026' })).toBeTruthy()
    expect(await within(list()).findByText('ปีเก่า', { exact: false })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'เดือนถัดไป' }))
    expect(screen.getByRole('heading', { name: 'มกราคม 2027' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'เดือนถัดไป' }))
    expect(screen.getByRole('heading', { name: 'กุมภาพันธ์ 2027' })).toBeTruthy()
  })

  it('navigates with a horizontal swipe (left = next, right = previous)', async () => {
    await renderScreen()
    const area = screen.getByRole('region', { name: 'รายการของเดือน' }).closest('section')!
    const swipe = (fromX: number, toX: number) => {
      fireEvent.touchStart(area, { touches: [{ clientX: fromX, clientY: 300 }] })
      fireEvent.touchEnd(area, { changedTouches: [{ clientX: toX, clientY: 306 }] })
    }
    swipe(300, 120)
    expect(screen.getByRole('heading', { name: 'กุมภาพันธ์ 2027' })).toBeTruthy()
    swipe(100, 300)
    swipe(100, 300)
    expect(screen.getByRole('heading', { name: 'ธันวาคม 2026' })).toBeTruthy()
    // a tiny movement or a vertical scroll does not change Month
    swipe(200, 190)
    expect(screen.getByRole('heading', { name: 'ธันวาคม 2026' })).toBeTruthy()
  })
})

describe('Entry form: add', () => {
  it('the form is always mounted, closed, and inert until ＋ is tapped', async () => {
    await renderScreen()
    expect(dialog()).toBeTruthy()
    expect(isOpen()).toBe(false)
  })

  it('focuses the amount input synchronously inside the ＋ click handler', async () => {
    await renderScreen()
    const amount = sheet().getByLabelText('จำนวนเงิน') as HTMLInputElement
    expect(amount.getAttribute('inputmode')).toBe('decimal')

    // A listener on document runs after React's handler for the same click but
    // before React flushes any state update (RTL batches inside act), so the
    // focus seen here can only come from a synchronous call in the handler.
    let focusedDuringClick: boolean | undefined
    const probe = () => {
      focusedDuringClick = document.activeElement === amount
    }
    document.addEventListener('click', probe)
    fireEvent.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    document.removeEventListener('click', probe)

    expect(focusedDuringClick).toBe(true)
    expect(isOpen()).toBe(true)
    expect(document.activeElement).toBe(amount)
  })

  it('an amount that is too large says so (and does not mention thousands separators)', async () => {
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    await user.keyboard('99999999999999999')
    await user.click(sheet().getByRole('button', { name: 'อาหาร' }))
    await user.click(sheet().getByRole('button', { name: 'บันทึก' }))
    const alert = await sheet().findByRole('alert')
    expect(alert.textContent).toBe('จำนวนเงินมากเกินไป')
    expect(await db.entries.count()).toBe(0)
  })

  it('an amount with a thousands separator still gets the thousands-separator message', async () => {
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    await user.keyboard('1.234.5')
    await user.click(sheet().getByRole('button', { name: 'อาหาร' }))
    await user.click(sheet().getByRole('button', { name: 'บันทึก' }))
    const alert = await sheet().findByRole('alert')
    expect(alert.textContent).toBe('จำนวนเงินไม่ถูกต้อง ไม่ต้องใส่ตัวคั่นหลักพัน')
  })

  it('records an Expense with 3 actions after ＋: amount, Category, Save', async () => {
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    // action 1: type the amount (already focused, nothing to tap first)
    await user.keyboard('12.5')
    // action 2: tap a Category
    await user.click(sheet().getByRole('button', { name: 'อาหาร' }))
    // action 3: Save
    await user.click(sheet().getByRole('button', { name: 'บันทึก' }))

    await waitFor(() => expect(isOpen()).toBe(false))
    const stored = await db.entries.toArray()
    expect(stored).toHaveLength(1)
    expect(stored[0]).toMatchObject({ kind: 'expense', amountMinor: 1250, currency: 'EUR', date: '2027-01-15' })
    expect(stored[0].note).toBeUndefined()

    // appears under the right day with the right signed amount
    const heading = await within(list()).findByRole('heading', { name: 'วันศุกร์ 15 มกราคม' })
    expect(heading).toBeTruthy()
    const row = within(list()).getByRole('button', { name: /อาหาร/ })
    expect(row.textContent).toContain('-€12.50')
    expect(within(totals()).getByText('-€12.50')).toBeTruthy()
  })

  it('defaults: Expense kind, EUR on first ever Entry, date today shown in ค.ศ.', async () => {
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    expect(sheet().getByRole('button', { name: 'รายจ่าย' }).getAttribute('aria-pressed')).toBe('true')
    expect(sheet().getByRole('button', { name: 'รายรับ' }).getAttribute('aria-pressed')).toBe('false')
    expect(sheet().getByRole('button', { name: 'EUR' }).getAttribute('aria-pressed')).toBe('true')
    expect((sheet().getByLabelText('วันที่') as HTMLInputElement).value).toBe('2027-01-15')
    expect(sheet().getByText('15 มกราคม 2027')).toBeTruthy()
  })

  it('Currency default follows the last saved Entry', async () => {
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    await user.keyboard('100')
    await user.click(sheet().getByRole('button', { name: 'THB' }))
    await user.click(sheet().getByRole('button', { name: 'อาหาร' }))
    await user.click(sheet().getByRole('button', { name: 'บันทึก' }))
    await waitFor(async () => expect((await getMeta(db))!.lastCurrency).toBe('THB'))

    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    expect(sheet().getByRole('button', { name: 'THB' }).getAttribute('aria-pressed')).toBe('true')
    expect(sheet().getByRole('button', { name: 'EUR' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('offers only Categories of the chosen kind and clears the selection when the kind changes', async () => {
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    const group = () => within(sheet().getByRole('group', { name: 'หมวดหมู่' }))
    expect(group().getAllByRole('button')).toHaveLength(11)
    expect(group().queryByRole('button', { name: 'เงินเดือน' })).toBeNull()
    await user.click(group().getByRole('button', { name: 'อาหาร' }))
    await user.click(sheet().getByRole('button', { name: 'รายรับ' }))
    expect(group().getAllByRole('button').map((b) => b.textContent)).toEqual(['💼เงินเดือน', '💻ฟรีแลนซ์/งานเสริม', '💰รายได้อื่น'])
    expect(group().getAllByRole('button').every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
  })

  it('does not offer hidden Categories for a new Entry', async () => {
    await db.categories.update(await categoryId('อาหาร'), { hidden: true })
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    expect(sheet().queryByRole('button', { name: 'อาหาร' })).toBeNull()
    expect(sheet().getByRole('button', { name: 'เดินทาง' })).toBeTruthy()
  })

  it('refuses to save without a valid amount or a Category and shows Thai errors', async () => {
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    await user.click(sheet().getByRole('button', { name: 'บันทึก' }))
    expect(sheet().getByText('ใส่จำนวนเงิน')).toBeTruthy()
    expect(sheet().getByText('เลือกหมวดหมู่')).toBeTruthy()
    expect(isOpen()).toBe(true)
    expect(await db.entries.count()).toBe(0)

    await user.type(sheet().getByLabelText('จำนวนเงิน'), '0')
    await user.click(sheet().getByRole('button', { name: 'อาหาร' }))
    await user.click(sheet().getByRole('button', { name: 'บันทึก' }))
    expect(sheet().getByText('จำนวนเงินต้องมากกว่า 0')).toBeTruthy()
    expect(await db.entries.count()).toBe(0)
  })

  it('accepts a comma decimal, a note, and any date (including other Months)', async () => {
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    await user.keyboard('7,5')
    await user.click(sheet().getByRole('button', { name: 'อาหาร' }))
    await user.type(sheet().getByLabelText('หมายเหตุ (ไม่บังคับ)'), 'กาแฟ')
    fireEvent.change(sheet().getByLabelText('วันที่'), { target: { value: '2026-11-03' } })
    expect(sheet().getByText('3 พฤศจิกายน 2026')).toBeTruthy()
    await user.click(sheet().getByRole('button', { name: 'บันทึก' }))
    const [stored] = await db.entries.toArray()
    expect(stored).toMatchObject({ amountMinor: 750, note: 'กาแฟ', date: '2026-11-03' })
  })

  it('closing without saving stores nothing', async () => {
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    await user.keyboard('5')
    await user.click(sheet().getByRole('button', { name: 'ปิด' }))
    expect(isOpen()).toBe(false)
    expect(await db.entries.count()).toBe(0)
  })
})

describe('Entry form: edit and delete', () => {
  it('tapping an Entry opens the form with its values; editing the amount updates the totals', async () => {
    await seedEntry({ note: 'ข้าว' })
    const user = await renderScreen()
    await user.click(await within(list()).findByRole('button', { name: /ข้าว/ }))
    expect(isOpen()).toBe(true)
    expect((sheet().getByLabelText('จำนวนเงิน') as HTMLInputElement).value).toBe('12.50')
    expect((sheet().getByLabelText('หมายเหตุ (ไม่บังคับ)') as HTMLInputElement).value).toBe('ข้าว')
    expect(sheet().getByRole('button', { name: 'อาหาร' }).getAttribute('aria-pressed')).toBe('true')

    const amount = sheet().getByLabelText('จำนวนเงิน')
    await user.clear(amount)
    await user.type(amount, '20')
    await user.click(sheet().getByRole('button', { name: 'บันทึก' }))

    await waitFor(() => expect(within(totals()).getByText('-€20.00')).toBeTruthy())
    expect(within(totals()).queryByText('-€12.50')).toBeNull()
    expect(await db.entries.count()).toBe(1)
  })

  it('does not show Delete on a new Entry', async () => {
    const user = await renderScreen()
    await user.click(screen.getByRole('button', { name: 'เพิ่มรายการ' }))
    expect(sheet().queryByRole('button', { name: 'ลบรายการ' })).toBeNull()
  })

  it('Delete asks for confirmation; cancelling keeps the Entry, confirming removes it', async () => {
    await seedEntry({ note: 'ข้าว' })
    const user = await renderScreen()
    await user.click(await within(list()).findByRole('button', { name: /ข้าว/ }))

    await user.click(sheet().getByRole('button', { name: 'ลบรายการ' }))
    expect(sheet().getByText('ลบรายการนี้ใช่หรือไม่?')).toBeTruthy()
    expect(await db.entries.count()).toBe(1)
    await user.click(sheet().getByRole('button', { name: 'ยกเลิก' }))
    expect(sheet().queryByText('ลบรายการนี้ใช่หรือไม่?')).toBeNull()
    expect(await db.entries.count()).toBe(1)

    await user.click(sheet().getByRole('button', { name: 'ลบรายการ' }))
    await user.click(sheet().getByRole('button', { name: 'ลบ' }))
    await waitFor(async () => expect(await db.entries.count()).toBe(0))
    expect(isOpen()).toBe(false)
    await within(list()).findByText('ยังไม่มีรายการในเดือนนี้')
    expect(screen.queryByRole('region', { name: 'สรุปเดือน' })).toBeNull()
  })

  it('an Entry whose Category is hidden still shows and selects it when editing', async () => {
    await seedEntry({ note: 'ข้าว' })
    await db.categories.update(await categoryId('อาหาร'), { hidden: true })
    const user = await renderScreen()
    await user.click(await within(list()).findByRole('button', { name: /ข้าว/ }))
    const food = sheet().getByRole('button', { name: 'อาหาร' })
    expect(food.getAttribute('aria-pressed')).toBe('true')
    // other hidden-free categories are still there, other hidden ones are not
    expect(sheet().getByRole('button', { name: 'เดินทาง' })).toBeTruthy()
    // and saving keeps it
    await user.click(sheet().getByRole('button', { name: 'บันทึก' }))
    expect((await db.entries.toArray())[0].categoryId).toBe(await categoryId('อาหาร'))
  })
})
