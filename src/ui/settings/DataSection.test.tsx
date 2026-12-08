import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addEntry } from '../../db/entries'
import { getMeta } from '../../db/meta'
import { META_ID, db, seedIfFirstLaunch } from '../../db/schema'
import { createBackup, parseBackup, serializeBackup, type Backup } from '../../domain/backup'
import { readLedgerSnapshot } from '../../db/backup'
import { DataSection } from './DataSection'

const NOW = new Date(2027, 0, 15, 12, 0) // local
const FIRST_USE = new Date(2026, 11, 1, 9, 0).getTime()

type ShareFn = (data: ShareData) => Promise<void>
type CanShareFn = (data: ShareData) => boolean

function setNavigatorShare(share?: ShareFn, canShare?: CanShareFn) {
  const nav = navigator as unknown as Record<string, unknown>
  delete nav.share
  delete nav.canShare
  if (share) Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true })
  if (canShare) Object.defineProperty(navigator, 'canShare', { value: canShare, configurable: true, writable: true })
}

function deferred() {
  let resolve!: () => void
  let reject!: (e: unknown) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const domError = (name: string) => Object.assign(new Error(name), { name })

function readBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer))
    r.onerror = () => reject(r.error)
    r.readAsArrayBuffer(blob)
  })
}
const readText = async (blob: Blob) => new TextDecoder().decode(await readBytes(blob))

let anchorClicks: { download: string }[] = []

async function resetDb() {
  await Promise.all([db.entries.clear(), db.categories.clear(), db.meta.clear()])
  await seedIfFirstLaunch(db, () => FIRST_USE)
}

async function catId(name: string) {
  return (await db.categories.toArray()).find((c) => c.name === name)!.id
}

async function seedEntries() {
  let t = NOW.getTime() - 100_000
  const clock = () => (t += 1000)
  await addEntry({ kind: 'expense', amountMinor: 1250, currency: 'EUR', categoryId: await catId('อาหาร'), date: '2027-01-14', note: 'กาแฟ, "ร้าน"\nใหม่' }, db, clock)
  await addEntry({ kind: 'income', amountMinor: 5_000_000, currency: 'THB', categoryId: await catId('เงินเดือน'), date: '2027-01-01' }, db, clock)
  await addEntry({ kind: 'expense', amountMinor: 999, currency: 'THB', categoryId: await catId('เดินทาง'), date: '2027-01-15' }, db, clock)
}

async function dump() {
  const s = await readLedgerSnapshot(db)
  const byId = <T extends { id: string }>(r: T[]) => [...r].sort((a, b) => (a.id < b.id ? -1 : 1))
  return { entries: byId(s.entries), categories: byId(s.categories), meta: s.meta }
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  await resetDb()
  setNavigatorShare()
  anchorClicks = []
  URL.createObjectURL = vi.fn(() => 'blob:test')
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    anchorClicks.push({ download: this.download })
  })
})

afterEach(() => {
  setNavigatorShare()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function renderSection() {
  render(<DataSection />)
  const section = await screen.findByRole('region', { name: 'ข้อมูล' })
  const backupBtn = within(section).getByRole('button', { name: 'สำรองข้อมูล' })
  const csvBtn = within(section).getByRole('button', { name: 'ส่งออก CSV' })
  await waitFor(() => expect((backupBtn as HTMLButtonElement).disabled).toBe(false))
  await waitFor(() => expect((csvBtn as HTMLButtonElement).disabled).toBe(false))
  return { section, backupBtn, csvBtn, picker: within(section).getByLabelText('กู้คืนข้อมูล') as HTMLInputElement }
}

/**
 * Clicks and reports how many times share() had been called by the time the
 * click event finished dispatching (a document listener runs after React's
 * handler, before any microtask). 1 proves share() ran synchronously inside
 * the tap handler, i.e. while iOS still counts the tap as user activation.
 */
function clickAndCountSyncShares(el: HTMLElement, share: { mock: { calls: unknown[] } }): number {
  let seen = -1
  const probe = () => {
    seen = share.mock.calls.length
  }
  document.addEventListener('click', probe)
  fireEvent.click(el)
  document.removeEventListener('click', probe)
  return seen
}

describe('Settings > ข้อมูล: last Backup line', () => {
  it('says "ยังไม่เคยสำรอง" before any Backup', async () => {
    const { section } = await renderSection()
    expect(within(section).getByText('ยังไม่เคยสำรอง')).toBeTruthy()
  })

  it('shows the last Backup date in ค.ศ.', async () => {
    await db.meta.update(META_ID, { lastBackupAt: new Date(2026, 11, 8, 0, 30).getTime() })
    const { section } = await renderSection()
    await within(section).findByText('สำรองล่าสุด: 8 ธันวาคม 2026')
  })
})

describe('Backup (สำรองข้อมูล)', () => {
  it('shares a valid Backup file synchronously in the tap, and sets lastBackupAt only when share resolves', async () => {
    await seedEntries()
    const pending = deferred()
    const share = vi.fn<ShareFn>(() => pending.promise)
    const canShare = vi.fn<CanShareFn>(() => true)
    setNavigatorShare(share, canShare)
    const { section, backupBtn } = await renderSection()

    expect(clickAndCountSyncShares(backupBtn, share)).toBe(1)
    const data = share.mock.calls[0][0]
    expect(Object.keys(data)).toEqual(['files'])
    const file = data.files![0]
    expect(file.name).toBe('monthly-ledger-backup-2027-01-15.json')
    expect(file.type).toBe('application/json')
    const parsed = parseBackup(await readText(file))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const before = await dump()
    expect(parsed.backup.entries).toHaveLength(3)
    expect([...parsed.backup.entries].sort((a, b) => (a.id < b.id ? -1 : 1))).toEqual(before.entries)
    expect(parsed.backup.exportedAt).toBe(NOW.getTime())

    // not yet: the share sheet is still open
    expect((await getMeta())!.lastBackupAt).toBeUndefined()

    await act(async () => pending.resolve())
    await waitFor(async () => expect((await getMeta())!.lastBackupAt).toBe(NOW.getTime()))
    await within(section).findByText('สำรองล่าสุด: 15 มกราคม 2027')
    expect(within(section).getByRole('status').textContent).toContain('สำรองข้อมูลแล้ว')
  })

  it('AbortError (cancelled) is silent and does not set lastBackupAt', async () => {
    await seedEntries()
    const share = vi.fn<ShareFn>(() => Promise.reject(domError('AbortError')))
    setNavigatorShare(share, () => true)
    const { section, backupBtn } = await renderSection()
    fireEvent.click(backupBtn)
    await act(async () => {})
    expect(share).toHaveBeenCalledTimes(1)
    expect((await getMeta())!.lastBackupAt).toBeUndefined()
    expect(within(section).queryByRole('alert')).toBeNull()
    expect(within(section).queryByRole('status')).toBeNull()
    expect(within(section).getByText('ยังไม่เคยสำรอง')).toBeTruthy()
  })

  it('a failed share shows a Thai error and does not set lastBackupAt', async () => {
    setNavigatorShare(() => Promise.reject(domError('NotAllowedError')), () => true)
    const { section, backupBtn } = await renderSection()
    fireEvent.click(backupBtn)
    const alert = await within(section).findByRole('alert')
    expect(alert.textContent).toBe('สำรองข้อมูลไม่สำเร็จ ลองอีกครั้ง')
    expect((await getMeta())!.lastBackupAt).toBeUndefined()
  })

  it('application/json refused -> shares as text/plain with the .json name, sets lastBackupAt on resolve', async () => {
    const share = vi.fn<ShareFn>(() => Promise.resolve())
    setNavigatorShare(share, (d) => d.files![0].type === 'text/plain')
    const { backupBtn } = await renderSection()
    expect(clickAndCountSyncShares(backupBtn, share)).toBe(1)
    const file = share.mock.calls[0][0].files![0]
    expect(file.type).toBe('text/plain')
    expect(file.name).toBe('monthly-ledger-backup-2027-01-15.json')
    expect(parseBackup(await readText(file)).ok).toBe(true)
    await waitFor(async () => expect((await getMeta())!.lastBackupAt).toBe(NOW.getTime()))
  })

  it('no file sharing -> <a download>, then asks "บันทึกไฟล์สำเร็จหรือไม่?"; "ไม่" leaves lastBackupAt unset, "ใช่" sets it', async () => {
    await seedEntries()
    const { section, backupBtn } = await renderSection()

    fireEvent.click(backupBtn)
    expect(anchorClicks).toEqual([{ download: 'monthly-ledger-backup-2027-01-15.json' }])
    let ask = await within(section).findByRole('alertdialog')
    expect(within(ask).getByText('บันทึกไฟล์สำเร็จหรือไม่?')).toBeTruthy()
    fireEvent.click(within(ask).getByRole('button', { name: 'ไม่' }))
    await waitFor(() => expect(within(section).queryByRole('alertdialog')).toBeNull())
    expect((await getMeta())!.lastBackupAt).toBeUndefined()

    vi.setSystemTime(new Date(2027, 0, 15, 12, 5))
    fireEvent.click(backupBtn)
    ask = await within(section).findByRole('alertdialog')
    fireEvent.click(within(ask).getByRole('button', { name: 'ใช่' }))
    await waitFor(async () => expect((await getMeta())!.lastBackupAt).toBe(new Date(2027, 0, 15, 12, 5).getTime()))
    await within(section).findByText('สำรองล่าสุด: 15 มกราคม 2027')
    expect(within(section).queryByRole('alertdialog')).toBeNull()
  })

  it('share present but canShare refuses both types -> download path too', async () => {
    const share = vi.fn<ShareFn>(() => Promise.resolve())
    setNavigatorShare(share, () => false)
    const { section, backupBtn } = await renderSection()
    fireEvent.click(backupBtn)
    expect(share).not.toHaveBeenCalled()
    expect(anchorClicks).toHaveLength(1)
    await within(section).findByText('บันทึกไฟล์สำเร็จหรือไม่?')
  })
})

describe('Restore (กู้คืนข้อมูล)', () => {
  async function validBackupFile(name = 'monthly-ledger-backup-2027-01-10.json'): Promise<{ file: File; backup: Backup }> {
    // a different "phone": its own Categories and Entries
    await resetDb()
    await seedEntries()
    const s = await readLedgerSnapshot(db)
    const backup = createBackup({ entries: s.entries, categories: s.categories, meta: { firstUseAt: 1_600_000_000_000, lastCurrency: 'THB' } }, new Date(2027, 0, 10, 20, 0).getTime())
    const file = new File([serializeBackup(backup)], name, { type: 'application/json' })
    // back to "this phone": fresh defaults with one different Entry
    await resetDb()
    await addEntry({ kind: 'expense', amountMinor: 4200, currency: 'EUR', categoryId: await catId('สุขภาพ'), date: '2027-01-12' })
    return { file, backup }
  }

  it('validates, asks with the Entry count, and replaces all data on confirm (meta per rule)', async () => {
    const { file, backup } = await validBackupFile()
    await db.meta.update(META_ID, { persisted: true, persistRequested: true })
    const { section, picker } = await renderSection()

    fireEvent.change(picker, { target: { files: [file] } })
    const dialog = await within(section).findByRole('alertdialog')
    expect(dialog.textContent).toContain('ไฟล์นี้มี 3 รายการ')
    expect(dialog.textContent).toContain('10 มกราคม 2027')
    expect(dialog.textContent).toContain('(1 รายการ)')
    // nothing changes before confirming
    expect(await db.entries.count()).toBe(1)

    fireEvent.click(within(dialog).getByRole('button', { name: 'กู้คืน' }))
    await within(section).findByText('กู้คืนข้อมูลแล้ว (3 รายการ)')
    const after = await dump()
    const sorted = <T extends { id: string }>(r: T[]) => [...r].sort((a, b) => (a.id < b.id ? -1 : 1))
    expect(after.entries).toEqual(sorted(backup.entries))
    expect(after.categories).toEqual(sorted(backup.categories))
    expect(after.meta).toEqual({
      id: META_ID,
      firstUseAt: 1_600_000_000_000,
      lastCurrency: 'THB',
      lastBackupAt: backup.exportedAt,
      persisted: true,
      persistRequested: true,
    })
    await within(section).findByText('สำรองล่าสุด: 10 มกราคม 2027')
  })

  it('cancel leaves data untouched', async () => {
    const { file } = await validBackupFile()
    const before = await dump()
    const { section, picker } = await renderSection()
    fireEvent.change(picker, { target: { files: [file] } })
    const dialog = await within(section).findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'ยกเลิก' }))
    await waitFor(() => expect(within(section).queryByRole('alertdialog')).toBeNull())
    expect(await dump()).toEqual(before)
  })

  const invalidFiles: [label: string, content: () => Promise<string>, message: string][] = [
    ['invalid JSON', async () => '{"app":"monthly-ledger", oops', 'ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง'],
    ['a non-object root', async () => '[1,2,3]', 'ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง'],
    [
      'wrong app',
      async () => JSON.stringify({ ...JSON.parse(await currentBackupText()), app: 'monthly-ledger-probe' }),
      'ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง',
    ],
    [
      'unknown schemaVersion',
      async () => JSON.stringify({ ...JSON.parse(await currentBackupText()), schemaVersion: 2 }),
      'ไฟล์สำรองนี้มาจากแอปเวอร์ชันที่ไม่รองรับ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง',
    ],
    [
      'a malformed Entry (amountMinor 0)',
      async () => {
        const f = JSON.parse(await currentBackupText())
        f.entries[0].amountMinor = 0
        return JSON.stringify(f)
      },
      'ไฟล์สำรองเสียหายหรือข้อมูลไม่ครบ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง',
    ],
    [
      'a malformed Entry (Feb 30)',
      async () => {
        const f = JSON.parse(await currentBackupText())
        f.entries[1].date = '2027-02-30'
        return JSON.stringify(f)
      },
      'ไฟล์สำรองเสียหายหรือข้อมูลไม่ครบ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง',
    ],
    [
      'a file with no Categories',
      async () => {
        const f = JSON.parse(await currentBackupText())
        f.categories = []
        f.entries = []
        return JSON.stringify(f)
      },
      'ไฟล์สำรองเสียหายหรือข้อมูลไม่ครบ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง',
    ],
    [
      'a crafted exportedAt that is not a valid Date',
      async () => {
        const f = JSON.parse(await currentBackupText())
        f.exportedAt = Number.MAX_SAFE_INTEGER
        return JSON.stringify(f)
      },
      'ไฟล์สำรองเสียหายหรือข้อมูลไม่ครบ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง',
    ],
    ['missing arrays', async () => JSON.stringify({ app: 'monthly-ledger', schemaVersion: 1, exportedAt: 1, meta: { firstUseAt: 1 } }), 'ไฟล์สำรองเสียหายหรือข้อมูลไม่ครบ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง'],
  ]

  async function currentBackupText(): Promise<string> {
    const s = await readLedgerSnapshot(db)
    return serializeBackup(createBackup({ entries: s.entries, categories: s.categories, meta: s.meta! }, 1))
  }

  it.each(invalidFiles)('rejects %s with a Thai message; no dialog; data unchanged', async (_label, content, message) => {
    await seedEntries()
    const text = await content()
    const before = await dump()
    const { section, picker } = await renderSection()
    fireEvent.change(picker, { target: { files: [new File([text], 'x.json', { type: 'application/json' })] } })
    const alert = await within(section).findByRole('alert')
    expect(alert.textContent).toBe(message)
    expect(within(section).queryByRole('alertdialog')).toBeNull()
    expect(await dump()).toEqual(before)
  })

  it('refuses a file over the size limit without reading it', async () => {
    const before = await dump()
    const { section, picker } = await renderSection()
    const big = new File(['{}'], 'big.json')
    Object.defineProperty(big, 'size', { value: 21 * 1024 * 1024 })
    fireEvent.change(picker, { target: { files: [big] } })
    expect((await within(section).findByRole('alert')).textContent).toBe('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง')
    expect(await dump()).toEqual(before)
  })

  it('a failure during the Restore transaction shows a Thai error and keeps the old data', async () => {
    const { file } = await validBackupFile()
    const before = await dump()
    const { section, picker } = await renderSection()
    fireEvent.change(picker, { target: { files: [file] } })
    const dialog = await within(section).findByRole('alertdialog')
    const hook = function () {
      throw new Error('disk full')
    }
    db.categories.hook('creating', hook)
    try {
      fireEvent.click(within(dialog).getByRole('button', { name: 'กู้คืน' }))
      const alert = await within(section).findByRole('alert')
      expect(alert.textContent).toBe('กู้คืนไม่สำเร็จ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง')
    } finally {
      db.categories.hook('creating').unsubscribe(hook)
    }
    expect(await dump()).toEqual(before)
  })

  it('the picker has no accept filter (iOS greys out .json files with one) and can pick the same file twice', async () => {
    const { file } = await validBackupFile()
    const { section, picker } = await renderSection()
    expect(picker.type).toBe('file')
    expect(picker.hasAttribute('accept')).toBe(false)
    fireEvent.change(picker, { target: { files: [file] } })
    await within(section).findByRole('alertdialog')
    expect(picker.value).toBe('')
  })
})

describe('CSV Export (ส่งออก CSV)', () => {
  it('shares monthly-ledger-YYYY-MM-DD.csv as text/csv, synchronously; BOM + Thai intact; never sets lastBackupAt', async () => {
    await seedEntries()
    const share = vi.fn<ShareFn>(() => Promise.resolve())
    setNavigatorShare(share, () => true)
    const { csvBtn } = await renderSection()
    expect(clickAndCountSyncShares(csvBtn, share)).toBe(1)
    const file = share.mock.calls[0][0].files![0]
    expect(file.name).toBe('monthly-ledger-2027-01-15.csv')
    expect(file.type).toBe('text/csv')
    const bytes = await readBytes(file)
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)
    expect(text).toBe(
      '﻿date,kind,amount,currency,category,note\r\n' +
        '2027-01-01,income,50000.00,THB,เงินเดือน,\r\n' +
        '2027-01-14,expense,12.50,EUR,อาหาร,"กาแฟ, ""ร้าน""\nใหม่"\r\n' +
        '2027-01-15,expense,9.99,THB,เดินทาง,\r\n',
    )
    await act(async () => {})
    expect((await getMeta())!.lastBackupAt).toBeUndefined()
  })

  it('falls back to text/plain named .csv, then to <a download> without asking', async () => {
    const share = vi.fn<ShareFn>(() => Promise.resolve())
    setNavigatorShare(share, (d) => d.files![0].type === 'text/plain')
    const { section, csvBtn } = await renderSection()
    fireEvent.click(csvBtn)
    expect(share.mock.calls[0][0].files![0].type).toBe('text/plain')
    expect(share.mock.calls[0][0].files![0].name).toBe('monthly-ledger-2027-01-15.csv')

    setNavigatorShare()
    fireEvent.click(csvBtn)
    expect(anchorClicks).toEqual([{ download: 'monthly-ledger-2027-01-15.csv' }])
    await act(async () => {})
    expect(within(section).queryByRole('alertdialog')).toBeNull()
    expect((await getMeta())!.lastBackupAt).toBeUndefined()
  })

  it('a failed CSV share shows a Thai error; a cancelled one is silent', async () => {
    setNavigatorShare(() => Promise.reject(domError('AbortError')), () => true)
    const { section, csvBtn } = await renderSection()
    fireEvent.click(csvBtn)
    await act(async () => {})
    expect(within(section).queryByRole('alert')).toBeNull()

    setNavigatorShare(() => Promise.reject(domError('NotAllowedError')), () => true)
    fireEvent.click(csvBtn)
    expect((await within(section).findByRole('alert')).textContent).toBe('ส่งออก CSV ไม่สำเร็จ ลองอีกครั้ง')
  })
})
