import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addEntry } from '../../db/entries'
import { getMeta } from '../../db/meta'
import { META_ID, db, seedIfFirstLaunch } from '../../db/schema'
import { parseBackup } from '../../domain/backup'
import { EntriesScreen } from '../entries/EntriesScreen'
import { BackupReminder } from './BackupReminder'

const FIRST_USE = new Date(2027, 0, 1, 10, 0).getTime()
const day = (n: number, h = 12) => new Date(2027, 0, 1 + n, h, 0) // n calendar days after 2027-01-01

type ShareFn = (data: ShareData) => Promise<void>

function setNavigatorShare(share?: ShareFn, canShare?: (d: ShareData) => boolean) {
  const nav = navigator as unknown as Record<string, unknown>
  delete nav.share
  delete nav.canShare
  if (share) Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true })
  if (canShare) Object.defineProperty(navigator, 'canShare', { value: canShare, configurable: true, writable: true })
}

let anchorClicks = 0

async function addOneEntry() {
  const food = (await db.categories.toArray()).find((c) => c.name === 'อาหาร')!.id
  await addEntry({ kind: 'expense', amountMinor: 1250, currency: 'EUR', categoryId: food, date: '2027-01-02' }, db, () => FIRST_USE + 1)
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await Promise.all([db.entries.clear(), db.categories.clear(), db.meta.clear()])
  await seedIfFirstLaunch(db, () => FIRST_USE)
  setNavigatorShare()
  anchorClicks = 0
  URL.createObjectURL = vi.fn(() => 'blob:test')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => void anchorClicks++)
})

afterEach(() => {
  setNavigatorShare()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const banner = () => screen.queryByRole('region', { name: 'เตือนสำรองข้อมูล' })

/** Renders and lets the live queries settle, then reports whether the banner is shown. */
async function shownAt(now: Date): Promise<boolean> {
  vi.setSystemTime(now)
  const { unmount } = render(<BackupReminder />)
  await act(async () => {
    await new Promise((r) => setTimeout(r, 100))
  })
  const shown = banner() !== null
  unmount()
  return shown
}

describe('Backup reminder banner', () => {
  it('never backed up: hidden at 29 and 30 days after first use, shown at 31', async () => {
    await addOneEntry()
    expect(await shownAt(day(29))).toBe(false)
    expect(await shownAt(day(30, 23))).toBe(false)
    expect(await shownAt(day(31, 0))).toBe(true)
  })

  it('with a prior Backup: hidden at 29 and 30 days after it, shown at 31 (firstUseAt ignored)', async () => {
    await addOneEntry()
    await db.meta.update(META_ID, { lastBackupAt: day(40, 10).getTime() })
    expect(await shownAt(day(40 + 29))).toBe(false)
    expect(await shownAt(day(40 + 30, 23))).toBe(false)
    expect(await shownAt(day(40 + 31, 0))).toBe(true)
  })

  it('needs at least one Entry', async () => {
    expect(await shownAt(day(200))).toBe(false)
  })

  it('explains why, in Thai, depending on whether a Backup was ever made', async () => {
    await addOneEntry()
    vi.setSystemTime(day(31))
    const first = render(<BackupReminder />)
    expect((await screen.findByRole('region', { name: 'เตือนสำรองข้อมูล' })).textContent).toContain('ยังไม่เคยสำรองข้อมูล')
    first.unmount()
    await db.meta.update(META_ID, { lastBackupAt: day(0).getTime() })
    render(<BackupReminder />)
    expect((await screen.findByRole('region', { name: 'เตือนสำรองข้อมูล' })).textContent).toContain('เกิน 30 วัน')
  })

  it('its button runs Backup (share synchronously in the tap) and the banner disappears after it resolves', async () => {
    await addOneEntry()
    vi.setSystemTime(day(31))
    let resolveShare!: () => void
    const share = vi.fn<ShareFn>(() => new Promise<void>((r) => (resolveShare = r)))
    setNavigatorShare(share, () => true)
    render(<BackupReminder />)
    const region = await screen.findByRole('region', { name: 'เตือนสำรองข้อมูล' })
    const btn = within(region).getByRole('button', { name: 'สำรองข้อมูล' }) as HTMLButtonElement
    await waitFor(() => expect(btn.disabled).toBe(false))

    let syncCalls = -1
    const probe = () => (syncCalls = share.mock.calls.length)
    document.addEventListener('click', probe)
    fireEvent.click(btn)
    document.removeEventListener('click', probe)
    expect(syncCalls).toBe(1)

    const file = share.mock.calls[0][0].files![0]
    expect(file.name).toBe('monthly-ledger-backup-2027-02-01.json')
    expect(parseBackup(await new Promise<string>((res) => {
      const r = new FileReader()
      r.onload = () => res(r.result as string)
      r.readAsText(file)
    })).ok).toBe(true)

    expect(banner()).not.toBeNull()
    await act(async () => resolveShare())
    await waitFor(() => expect(banner()).toBeNull())
    expect((await getMeta())!.lastBackupAt).toBe(day(31).getTime())
  })

  it('stays after a cancelled share', async () => {
    await addOneEntry()
    vi.setSystemTime(day(31))
    setNavigatorShare(() => Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })), () => true)
    render(<BackupReminder />)
    const region = await screen.findByRole('region', { name: 'เตือนสำรองข้อมูล' })
    const btn = within(region).getByRole('button', { name: 'สำรองข้อมูล' }) as HTMLButtonElement
    await waitFor(() => expect(btn.disabled).toBe(false))
    fireEvent.click(btn)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 100))
    })
    expect(banner()).not.toBeNull()
    expect((await getMeta())!.lastBackupAt).toBeUndefined()
  })

  it('download path: asks, and disappears only after "ใช่"', async () => {
    await addOneEntry()
    vi.setSystemTime(day(31))
    render(<BackupReminder />)
    const region = await screen.findByRole('region', { name: 'เตือนสำรองข้อมูล' })
    const btn = within(region).getByRole('button', { name: 'สำรองข้อมูล' }) as HTMLButtonElement
    await waitFor(() => expect(btn.disabled).toBe(false))
    fireEvent.click(btn)
    expect(anchorClicks).toBe(1)
    fireEvent.click(within(await within(region).findByRole('alertdialog')).getByRole('button', { name: 'ไม่' }))
    await waitFor(() => expect(within(region).queryByRole('alertdialog')).toBeNull())
    expect(banner()).not.toBeNull()

    fireEvent.click(btn)
    fireEvent.click(within(await within(region).findByRole('alertdialog')).getByRole('button', { name: 'ใช่' }))
    await waitFor(() => expect(banner()).toBeNull())
  })

  it('is mounted on the Entries tab', async () => {
    await addOneEntry()
    vi.setSystemTime(day(31))
    render(<EntriesScreen />)
    await screen.findByRole('region', { name: 'เตือนสำรองข้อมูล' })
  })
})
