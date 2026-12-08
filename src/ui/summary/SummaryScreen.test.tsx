import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addEntry } from '../../db/entries'
import { db, seedIfFirstLaunch, META_ID } from '../../db/schema'
import { SummaryScreen } from './SummaryScreen'

const NOW = new Date(2027, 0, 15, 12, 0) // 2027-01-15 local

async function resetDb() {
  await Promise.all([db.entries.clear(), db.categories.clear(), db.meta.clear()])
  await seedIfFirstLaunch(db)
}

async function categoryId(name: string) {
  return (await db.categories.toArray()).find((c) => c.name === name)!.id
}

async function seed(over: Partial<Parameters<typeof addEntry>[0]> & { cat?: string } = {}) {
  const { cat, ...rest } = over
  return addEntry(
    {
      kind: 'expense',
      amountMinor: 1000,
      currency: 'EUR',
      categoryId: await categoryId(cat ?? 'อาหาร'),
      date: '2027-01-10',
      ...rest,
    },
    db,
  )
}

const figures = () => screen.getByRole('region', { name: 'สรุปเดือน' })
const toggle = (name: 'EUR' | 'THB') => screen.getByRole('button', { name })

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  await resetDb()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('SummaryScreen across midnight', () => {
  afterEach(() => {
    Reflect.deleteProperty(document, 'visibilityState')
  })

  function resumeApp() {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' })
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
  }

  it('moves to the new current Month when resumed after midnight into a new Month', async () => {
    vi.setSystemTime(new Date(2026, 11, 31, 23, 50))
    render(<SummaryScreen />)
    expect(await screen.findByRole('heading', { name: 'ธันวาคม 2026' })).toBeTruthy()
    vi.setSystemTime(new Date(2027, 0, 1, 0, 10))
    resumeApp()
    expect(await screen.findByRole('heading', { name: 'มกราคม 2027' })).toBeTruthy()
  })

  it('does not move if the owner had navigated to another Month', async () => {
    vi.setSystemTime(new Date(2026, 11, 31, 23, 50))
    const user = userEvent.setup()
    render(<SummaryScreen />)
    await user.click(await screen.findByRole('button', { name: 'เดือนก่อนหน้า' }))
    vi.setSystemTime(new Date(2027, 0, 1, 0, 10))
    resumeApp()
    expect(screen.getByRole('heading', { name: 'พฤศจิกายน 2026' })).toBeTruthy()
  })
})

describe('SummaryScreen', () => {
  it('shows the Month header and Income / Expense / balance for the default Currency (EUR when no Entry was ever saved)', async () => {
    await seed({ kind: 'income', cat: 'เงินเดือน', amountMinor: 200000 })
    await seed({ amountMinor: 12550 })
    await db.meta.update(META_ID, { lastCurrency: undefined })
    render(<SummaryScreen />)

    expect(await screen.findByRole('heading', { name: 'มกราคม 2027' })).toBeTruthy()
    expect(toggle('EUR').getAttribute('aria-pressed')).toBe('true')
    expect(toggle('THB').getAttribute('aria-pressed')).toBe('false')
    const f = within(await screen.findByRole('region', { name: 'สรุปเดือน' }))
    expect(f.getByText('€2,000.00')).toBeTruthy()
    expect(f.getByText('€125.50')).toBeTruthy()
    expect(f.getByText('€1,874.50')).toBeTruthy()
  })

  it('defaults the Currency to meta.lastCurrency', async () => {
    await seed({ currency: 'THB', amountMinor: 50000 }) // addEntry sets lastCurrency = THB
    render(<SummaryScreen />)
    await screen.findByRole('region', { name: 'สรุปเดือน' })
    expect(toggle('THB').getAttribute('aria-pressed')).toBe('true')
    expect(within(figures()).getAllByText('฿500.00').length).toBeGreaterThan(0)
  })

  it('shows a negative balance with a minus sign', async () => {
    await seed({ amountMinor: 500 })
    render(<SummaryScreen />)
    const f = within(await screen.findByRole('region', { name: 'สรุปเดือน' }))
    expect(f.getByText('-€5.00')).toBeTruthy()
  })

  it('toggling Currency never shows a number of the other Currency anywhere', async () => {
    await seed({ currency: 'EUR', amountMinor: 11100 })
    await seed({ currency: 'EUR', kind: 'income', cat: 'เงินเดือน', amountMinor: 30000 })
    await seed({ currency: 'THB', amountMinor: 999900, cat: 'เดินทาง' })
    await seed({ currency: 'EUR', amountMinor: 11100, date: '2026-12-05' })
    await seed({ currency: 'THB', amountMinor: 777700, date: '2026-12-05' })
    const user = userEvent.setup()
    const { container } = render(<SummaryScreen />)
    await screen.findByRole('region', { name: 'สรุปเดือน' })

    // last saved Entry was THB 2026-12 -> THB is the default; switch both ways several times
    for (const [show, hide, sym, other] of [
      ['EUR', 'THB', '€', '฿'],
      ['THB', 'EUR', '฿', '€'],
      ['EUR', 'THB', '€', '฿'],
    ] as const) {
      await user.click(toggle(show))
      await waitFor(() => expect(toggle(show).getAttribute('aria-pressed')).toBe('true'))
      expect(toggle(hide).getAttribute('aria-pressed')).toBe('false')
      const text = container.textContent ?? ''
      expect(text).toContain(sym)
      expect(text).not.toContain(other)
      // also in the accessible names (chart labels, bar titles)
      const labels = [...container.querySelectorAll('[aria-label], title')].map((n) => n.getAttribute('aria-label') ?? n.textContent ?? '')
      expect(labels.join(' ')).not.toContain(other)
    }
    expect(container.textContent).toContain('€111.00')
    expect(container.textContent).not.toContain('9,999.00')
  })

  it('shows the Expense donut legend with icon, name, amount and percent, hidden Category included', async () => {
    await seed({ cat: 'อาหาร', amountMinor: 3000 })
    await seed({ cat: 'เดินทาง', amountMinor: 1000 })
    const travel = await categoryId('เดินทาง')
    await db.categories.update(travel, { hidden: true })
    render(<SummaryScreen />)
    const legend = within(await screen.findByRole('list', { name: 'รายจ่ายตามหมวดหมู่' }))
    const rows = legend.getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(rows[0].textContent).toContain('🍜')
    expect(rows[0].textContent).toContain('อาหาร')
    expect(rows[0].textContent).toContain('€30.00')
    expect(rows[0].textContent).toContain('75%')
    expect(rows[1].textContent).toContain('เดินทาง')
    expect(rows[1].textContent).toContain('€10.00')
    expect(rows[1].textContent).toContain('25%')
  })

  it('draws the donut (one segment per Category) and the 6-Month bar chart as SVG', async () => {
    await seed({ cat: 'อาหาร', amountMinor: 3000 })
    await seed({ cat: 'เดินทาง', amountMinor: 1000 })
    await seed({ date: '2026-08-02', amountMinor: 700 })
    const { container } = render(<SummaryScreen />)
    await screen.findByRole('list', { name: 'รายจ่ายตามหมวดหมู่' })
    const donut = screen.getByRole('img', { name: /รายจ่ายตามหมวดหมู่/ })
    expect(donut.tagName.toLowerCase()).toBe('svg')
    expect(donut.querySelectorAll('circle[data-segment]')).toHaveLength(2)
    const bars = screen.getByRole('img', { name: /รายรับ.*รายจ่าย.*6 เดือน/ })
    expect(bars.tagName.toLowerCase()).toBe('svg')
    expect(bars.querySelectorAll('rect[data-bar]')).toHaveLength(12)
    // Month labels in Thai, oldest first: Aug .. Jan
    const labels = [...bars.querySelectorAll('text[data-month]')].map((t) => t.textContent)
    expect(labels).toEqual(['ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.', 'ม.ค.'])
    expect(container.querySelector('svg image, script')).toBeNull()
  })

  it('shows the empty state when the Month has no Entries in the selected Currency, then recovers on toggle', async () => {
    await seed({ currency: 'THB', amountMinor: 50000 })
    const user = userEvent.setup()
    render(<SummaryScreen />)
    await screen.findByRole('region', { name: 'สรุปเดือน' })
    await user.click(toggle('EUR'))
    expect(await screen.findByText('ไม่มีรายการ EUR ในเดือนนี้')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'สรุปเดือน' })).toBeNull()
    expect(screen.queryByRole('list', { name: 'รายจ่ายตามหมวดหมู่' })).toBeNull()
    await user.click(toggle('THB'))
    expect(await screen.findByRole('region', { name: 'สรุปเดือน' })).toBeTruthy()
    expect(screen.queryByText('ไม่มีรายการ EUR ในเดือนนี้')).toBeNull()
  })

  it('shows the empty state for a Month with zero Entries at all', async () => {
    render(<SummaryScreen />)
    expect(await screen.findByText('ไม่มีรายการ EUR ในเดือนนี้')).toBeTruthy()
  })

  it('says there is no Expense when the Month has only Income', async () => {
    await seed({ kind: 'income', cat: 'เงินเดือน', amountMinor: 1000 })
    render(<SummaryScreen />)
    await screen.findByRole('region', { name: 'สรุปเดือน' })
    expect(screen.getByText('ไม่มีรายจ่ายในเดือนนี้')).toBeTruthy()
    expect(screen.queryByRole('list', { name: 'รายจ่ายตามหมวดหมู่' })).toBeNull()
  })

  it('navigates Months with the arrows and a horizontal swipe, and the figures follow', async () => {
    await seed({ amountMinor: 1000 })
    await seed({ amountMinor: 2000, date: '2026-12-31' })
    const user = userEvent.setup()
    const { container } = render(<SummaryScreen />)
    await screen.findByRole('region', { name: 'สรุปเดือน' })

    await user.click(screen.getByRole('button', { name: 'เดือนก่อนหน้า' }))
    expect(await screen.findByRole('heading', { name: 'ธันวาคม 2026' })).toBeTruthy()
    await waitFor(() => expect(within(figures()).getAllByText('€20.00').length).toBeGreaterThan(0))

    const area = container.querySelector('.summary-screen')!
    fireEvent.touchStart(area, { touches: [{ clientX: 300, clientY: 100 }] })
    fireEvent.touchEnd(area, { changedTouches: [{ clientX: 100, clientY: 110 }] })
    expect(await screen.findByRole('heading', { name: 'มกราคม 2027' })).toBeTruthy()
    await waitFor(() => expect(within(figures()).getAllByText('€10.00').length).toBeGreaterThan(0))
  })

  it('bar chart covers the 6 Months ending at the selected Month for the chosen Currency only', async () => {
    await seed({ amountMinor: 1000 })
    await seed({ amountMinor: 4000, date: '2026-09-05' })
    await seed({ currency: 'THB', amountMinor: 9900000, date: '2026-09-06' })
    await db.meta.update(META_ID, { lastCurrency: 'EUR' })
    render(<SummaryScreen />)
    const bars = await screen.findByRole('img', { name: /รายรับ.*รายจ่าย.*6 เดือน/ })
    const titles = [...bars.querySelectorAll('title')].map((t) => t.textContent ?? '')
    expect(titles.some((t) => t.includes('€40.00'))).toBe(true)
    expect(titles.join(' ')).not.toContain('฿')
    expect(titles.join(' ')).not.toContain('99,000')
  })
})
