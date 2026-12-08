import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Category, Entry, Meta } from '../db/schema'
import {
  BACKUP_APP,
  BACKUP_SCHEMA_VERSION,
  backupErrorMessage,
  backupFileName,
  createBackup,
  parseBackup,
  serializeBackup,
  type BackupErrorCode,
} from './backup'

const cats: Category[] = [
  { id: 'c-salary', kind: 'income', name: 'เงินเดือน', icon: '💼', hidden: false, order: 0 },
  { id: 'c-food', kind: 'expense', name: 'อาหาร', icon: '🍜', hidden: false, order: 3 },
  { id: 'c-fun', kind: 'expense', name: 'บันเทิง', icon: '🎬', hidden: true, order: 10 },
]

const entries: Entry[] = [
  {
    id: 'e1',
    kind: 'expense',
    amountMinor: 1250,
    currency: 'EUR',
    categoryId: 'c-food',
    date: '2027-01-15',
    note: 'กาแฟ, "ร้านใหม่"\nบรรทัดสอง',
    createdAt: 1_800_000_000_000,
    updatedAt: 1_800_000_000_500,
  },
  {
    id: 'e2',
    kind: 'income',
    amountMinor: 5_000_000,
    currency: 'THB',
    categoryId: 'c-salary',
    date: '2027-02-28',
    createdAt: 1_800_000_001_000,
    updatedAt: 1_800_000_001_000,
  },
  {
    id: 'e3',
    kind: 'expense',
    amountMinor: 1,
    currency: 'THB',
    categoryId: 'c-fun', // hidden Categories are valid targets
    date: '2028-02-29', // leap day
    createdAt: 1_800_000_002_000,
    updatedAt: 1_800_000_003_000,
  },
]

const meta: Meta = {
  id: 'app',
  firstUseAt: 1_700_000_000_000,
  lastCurrency: 'THB',
  lastBackupAt: 1_750_000_000_000,
  persisted: true,
  persistRequested: true,
}

const EXPORTED_AT = 1_800_000_009_999
/** The fixtures are dated early 2027; pin "now" just after them so the not-in-the-future rule passes. */
const NOW = 1_800_000_100_000
const DAY_MS = 86_400_000

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})
afterEach(() => {
  vi.useRealTimers()
})

function validFile(): Record<string, unknown> {
  return JSON.parse(serializeBackup(createBackup({ entries, categories: cats, meta }, EXPORTED_AT)))
}

function parseObj(obj: unknown) {
  return parseBackup(JSON.stringify(obj))
}

function expectRejected(text: string, code: BackupErrorCode) {
  const r = parseBackup(text)
  expect(r.ok).toBe(false)
  if (r.ok) throw new Error('unexpectedly accepted')
  expect(r.code).toBe(code)
  return r
}

describe('createBackup', () => {
  it('has the agreed top-level shape', () => {
    const b = createBackup({ entries, categories: cats, meta }, EXPORTED_AT)
    expect(Object.keys(b).sort()).toEqual(['app', 'categories', 'entries', 'exportedAt', 'meta', 'schemaVersion'])
    expect(b.app).toBe('monthly-ledger')
    expect(b.schemaVersion).toBe(1)
    expect(b.exportedAt).toBe(EXPORTED_AT)
    expect(b.entries).toEqual(entries)
    expect(b.categories).toEqual(cats)
  })

  it('meta carries only firstUseAt and lastCurrency (never id, persisted, persistRequested, lastBackupAt)', () => {
    const b = createBackup({ entries, categories: cats, meta }, EXPORTED_AT)
    expect(b.meta).toEqual({ firstUseAt: 1_700_000_000_000, lastCurrency: 'THB' })
    const noCurrency = createBackup({ entries: [], categories: [], meta: { ...meta, lastCurrency: undefined } }, 1)
    expect(noCurrency.meta).toEqual({ firstUseAt: 1_700_000_000_000 })
    expect('lastCurrency' in noCurrency.meta).toBe(false)
  })

  it('serializes to JSON that parses back to an equal Backup', () => {
    const b = createBackup({ entries, categories: cats, meta }, EXPORTED_AT)
    const r = parseBackup(serializeBackup(b))
    expect(r).toEqual({ ok: true, backup: b })
  })
})

describe('backupFileName', () => {
  it('uses the local date', () => {
    expect(backupFileName(new Date(2027, 0, 1, 0, 30))).toBe('monthly-ledger-backup-2027-01-01.json')
    expect(backupFileName(new Date(2026, 11, 31, 23, 59))).toBe('monthly-ledger-backup-2026-12-31.json')
  })
})

describe('parseBackup accepts', () => {
  it('a file produced by createBackup, keeping ids and every field', () => {
    const r = parseObj(validFile())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.backup.entries).toEqual(entries)
    expect(r.backup.categories).toEqual(cats)
    expect(r.backup.meta).toEqual({ firstUseAt: 1_700_000_000_000, lastCurrency: 'THB' })
    expect(r.backup.exportedAt).toBe(EXPORTED_AT)
  })

  it('empty entries (with Categories)', () => {
    const f = validFile()
    f.entries = []
    const r = parseObj(f)
    expect(r.ok && r.backup.entries.length === 0 && r.backup.categories.length === 3).toBe(true)
  })

  it('timestamps up to one day ahead of now (clock skew between phones)', () => {
    const f = validFile()
    f.exportedAt = NOW + DAY_MS
    f.meta = { firstUseAt: NOW + DAY_MS }
    expect(parseObj(f).ok).toBe(true)
  })

  it('meta without lastCurrency', () => {
    const f = validFile()
    f.meta = { firstUseAt: 5 }
    const r = parseObj(f)
    expect(r.ok && r.backup.meta).toEqual({ firstUseAt: 5 })
  })

  it('a leading UTF-8 BOM', () => {
    expect(parseBackup('﻿' + JSON.stringify(validFile())).ok).toBe(true)
  })

  it('drops unknown fields instead of storing them', () => {
    const f = validFile() as { entries: Record<string, unknown>[]; categories: Record<string, unknown>[]; meta: Record<string, unknown>; extra?: unknown }
    f.entries[0].junk = 1
    f.categories[0].junk = 2
    f.meta.persisted = false
    f.meta.lastBackupAt = 1
    f.meta.id = 'other'
    f.extra = 'x'
    const r = parseObj(f)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.backup.entries[0]).toEqual(entries[0])
    expect(r.backup.categories[0]).toEqual(cats[0])
    expect(r.backup.meta).toEqual({ firstUseAt: 1_700_000_000_000, lastCurrency: 'THB' })
    expect('extra' in r.backup).toBe(false)
  })
})

describe('parseBackup rejects', () => {
  it('text that is not JSON', () => {
    for (const t of ['', '{', 'hello', '{"app": "monthly-ledger",}', 'undefined']) expectRejected(t, 'notJson')
  })

  it('a root that is not an object', () => {
    for (const t of ['[]', 'null', '"monthly-ledger"', '42', 'true']) expectRejected(t, 'notBackup')
  })

  it('a wrong or missing app', () => {
    for (const app of [undefined, 'monthly-ledger-probe', 'Monthly-Ledger', 1]) {
      const f = validFile()
      f.app = app
      expectRejected(JSON.stringify(f), 'notBackup')
    }
  })

  it('an unknown or missing schemaVersion', () => {
    for (const v of [undefined, 0, 2, '1', 1.5, null]) {
      const f = validFile()
      f.schemaVersion = v
      expectRejected(JSON.stringify(f), 'unsupportedVersion')
    }
  })

  it('missing or non-array entries / categories, missing meta', () => {
    for (const [key, value] of [
      ['entries', undefined],
      ['entries', {}],
      ['entries', 'x'],
      ['categories', undefined],
      ['categories', null],
      ['meta', undefined],
      ['meta', []],
      ['meta', 'x'],
    ] as const) {
      const f = validFile()
      f[key] = value
      expectRejected(JSON.stringify(f), 'invalid')
    }
  })

  it('a bad exportedAt (it becomes lastBackupAt on Restore)', () => {
    for (const v of [undefined, '2027-01-01', -1, 1.5, null]) {
      const f = validFile()
      f.exportedAt = v
      expectRejected(JSON.stringify(f), 'invalid')
    }
  })

  it('an exportedAt that is not a valid Date or is more than a day in the future (it is formatted on screen)', () => {
    for (const v of [Number.MAX_SAFE_INTEGER, 8.64e15 + 1, 8.64e15, NOW + DAY_MS + 1, 1e15]) {
      const f = validFile()
      f.exportedAt = v
      const r = expectRejected(JSON.stringify(f), 'invalid')
      expect(backupErrorMessage(r.code)).toContain('ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง')
    }
  })

  it('meta timestamps that are not a valid Date or are too far in the future', () => {
    for (const m of [
      { firstUseAt: Number.MAX_SAFE_INTEGER },
      { firstUseAt: NOW + DAY_MS + 1 },
      { firstUseAt: 1, lastBackupAt: Number.MAX_SAFE_INTEGER },
      { firstUseAt: 1, lastBackupAt: NOW + DAY_MS + 1 },
      { firstUseAt: 1, lastBackupAt: 'x' },
      { firstUseAt: 1, lastBackupAt: -1 },
    ]) {
      const f = validFile()
      f.meta = m
      expectRejected(JSON.stringify(f), 'invalid')
    }
  })

  it('a present lastBackupAt that is valid is accepted but not kept', () => {
    const f = validFile()
    f.meta = { firstUseAt: 1, lastBackupAt: NOW }
    const r = parseObj(f)
    expect(r.ok && r.backup.meta).toEqual({ firstUseAt: 1 })
  })

  it('no Categories at all (the app would be left unusable)', () => {
    for (const entriesValue of [[], validFile().entries]) {
      const f = validFile()
      f.categories = []
      f.entries = entriesValue
      const r = expectRejected(JSON.stringify(f), 'invalid')
      expect(backupErrorMessage(r.code)).toBe('ไฟล์สำรองเสียหายหรือข้อมูลไม่ครบ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง')
    }
  })

  it('bad meta fields', () => {
    for (const m of [{}, { firstUseAt: 'x' }, { firstUseAt: -5 }, { firstUseAt: 1, lastCurrency: 'USD' }, { firstUseAt: 1, lastCurrency: null }]) {
      const f = validFile()
      f.meta = m
      expectRejected(JSON.stringify(f), 'invalid')
    }
  })

  type Mutation = [label: string, mutate: (f: { entries: Record<string, unknown>[]; categories: Record<string, unknown>[] }) => void]

  const entryMutations: Mutation[] = [
    ['entry not an object', (f) => void (f.entries[0] = 'e1' as unknown as Record<string, unknown>)],
    ['entry null', (f) => void (f.entries[0] = null as unknown as Record<string, unknown>)],
    ['entry id missing', (f) => void delete f.entries[0].id],
    ['entry id empty', (f) => void (f.entries[0].id = '')],
    ['entry id not a string', (f) => void (f.entries[0].id = 7)],
    ['entry ids not unique', (f) => void (f.entries[1].id = 'e1')],
    ['kind not in enum', (f) => void (f.entries[0].kind = 'transfer')],
    ['kind missing', (f) => void delete f.entries[0].kind],
    ['currency not in enum', (f) => void (f.entries[0].currency = 'USD')],
    ['currency lowercase', (f) => void (f.entries[0].currency = 'eur')],
    ['amountMinor zero', (f) => void (f.entries[0].amountMinor = 0)],
    ['amountMinor negative', (f) => void (f.entries[0].amountMinor = -1250)],
    ['amountMinor fractional', (f) => void (f.entries[0].amountMinor = 12.5)],
    ['amountMinor a string', (f) => void (f.entries[0].amountMinor = '1250')],
    ['amountMinor unsafe', (f) => void (f.entries[0].amountMinor = 2 ** 53)],
    ['date wrong format', (f) => void (f.entries[0].date = '2027-1-15')],
    ['date with time', (f) => void (f.entries[0].date = '2027-01-15T00:00:00Z')],
    ['date not a real day (Feb 30)', (f) => void (f.entries[0].date = '2027-02-30')],
    ['date not a real day (Feb 29 non-leap)', (f) => void (f.entries[0].date = '2027-02-29')],
    ['date month 13', (f) => void (f.entries[0].date = '2027-13-01')],
    ['date not a string', (f) => void (f.entries[0].date = 20270115)],
    ['categoryId missing', (f) => void delete f.entries[0].categoryId],
    ['categoryId not in categories', (f) => void (f.entries[0].categoryId = 'c-nope')],
    ['categoryId of the other kind', (f) => void (f.entries[0].categoryId = 'c-salary')],
    ['note not a string', (f) => void (f.entries[0].note = 5)],
    ['note null', (f) => void (f.entries[0].note = null)],
    ['createdAt missing', (f) => void delete f.entries[0].createdAt],
    ['updatedAt not a number', (f) => void (f.entries[0].updatedAt = 'yesterday')],
  ]

  const categoryMutations: Mutation[] = [
    ['category not an object', (f) => void (f.categories[0] = [] as unknown as Record<string, unknown>)],
    ['category id empty', (f) => void (f.categories[2].id = '')],
    ['category ids not unique', (f) => void (f.categories[2].id = 'c-food')],
    ['category name empty', (f) => void (f.categories[0].name = '')],
    ['category name blank', (f) => void (f.categories[0].name = '   ')],
    ['category name not a string', (f) => void (f.categories[0].name = 1)],
    ['category kind not in enum', (f) => void (f.categories[0].kind = 'both')],
    ['category icon missing', (f) => void delete f.categories[0].icon],
    ['category hidden not a boolean', (f) => void (f.categories[0].hidden = 'no')],
    ['category order not an integer', (f) => void (f.categories[0].order = 1.5)],
  ]

  it.each([...entryMutations, ...categoryMutations])('%s', (_label, mutate) => {
    const f = validFile() as unknown as { entries: Record<string, unknown>[]; categories: Record<string, unknown>[] }
    mutate(f)
    expectRejected(JSON.stringify(f), 'invalid')
  })
})

describe('backupErrorMessage', () => {
  it('is Thai for every code', () => {
    for (const code of ['notJson', 'notBackup', 'unsupportedVersion', 'invalid'] as const) {
      const msg = backupErrorMessage(code)
      expect(msg).toMatch(/[฀-๿]/)
      expect(msg).not.toMatch(/[A-Za-z]/)
    }
  })
})

describe('constants', () => {
  it('are the agreed identifiers', () => {
    expect(BACKUP_APP).toBe('monthly-ledger')
    expect(BACKUP_SCHEMA_VERSION).toBe(1)
  })
})
