/**
 * Backup file: serialisation and full validation (pure, no Dexie/React).
 *
 * A Backup is all of the owner's data in one JSON file, used to Restore on this
 * or another phone. It is not the CSV Export (see GLOSSARY.md).
 *
 * Shape: { app: "monthly-ledger", schemaVersion: 1, exportedAt, entries, categories, meta }
 * - exportedAt: epoch milliseconds (same unit as meta.lastBackupAt, which
 *   Restore sets to this value).
 * - meta: only { firstUseAt, lastCurrency? }. `persisted`, `persistRequested`
 *   and the row `id` describe this device, not the data, and are never
 *   exported or restored; `lastBackupAt` is represented by `exportedAt`.
 */
import type { Category, Currency, Entry, Kind, Meta } from '../db/schema'
import { isValidDateString, todayLocal } from './dates'

export const BACKUP_APP = 'monthly-ledger'
export const BACKUP_SCHEMA_VERSION = 1
export const BACKUP_MIME = 'application/json'
/** Files larger than this are refused before reading (a year of Entries is well under 1 MB). */
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024

export interface BackupMeta {
  firstUseAt: number
  lastCurrency?: Currency
}

export interface Backup {
  app: typeof BACKUP_APP
  schemaVersion: typeof BACKUP_SCHEMA_VERSION
  exportedAt: number
  entries: Entry[]
  categories: Category[]
  meta: BackupMeta
}

export interface BackupSource {
  entries: Entry[]
  categories: Category[]
  meta: Pick<Meta, 'firstUseAt' | 'lastCurrency'>
}

export function createBackup(data: BackupSource, exportedAt: number): Backup {
  const meta: BackupMeta = { firstUseAt: data.meta.firstUseAt }
  if (data.meta.lastCurrency !== undefined) meta.lastCurrency = data.meta.lastCurrency
  return {
    app: BACKUP_APP,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    entries: data.entries,
    categories: data.categories,
    meta,
  }
}

export function serializeBackup(backup: Backup): string {
  return JSON.stringify(backup, null, 1)
}

/** `monthly-ledger-backup-YYYY-MM-DD.json`, local date. */
export function backupFileName(at: Date): string {
  return `monthly-ledger-backup-${todayLocal(at)}.json`
}

/**
 * notJson: not parseable; notBackup: root not an object or `app` is not ours;
 * unsupportedVersion: schemaVersion is not 1; invalid: anything else malformed.
 */
export type BackupErrorCode = 'notJson' | 'notBackup' | 'unsupportedVersion' | 'invalid'

/** `detail` is for tests and debugging only; the UI shows backupErrorMessage(code). */
export type ParseBackupResult = { ok: true; backup: Backup } | { ok: false; code: BackupErrorCode; detail: string }

const MESSAGES: Record<BackupErrorCode, string> = {
  notJson: 'ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง',
  notBackup: 'ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง',
  unsupportedVersion: 'ไฟล์สำรองนี้มาจากแอปเวอร์ชันที่ไม่รองรับ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง',
  invalid: 'ไฟล์สำรองเสียหายหรือข้อมูลไม่ครบ ข้อมูลเดิมไม่ถูกเปลี่ยนแปลง',
}

export function backupErrorMessage(code: BackupErrorCode): string {
  return MESSAGES[code]
}

type Obj = Record<string, unknown>

const KINDS: readonly Kind[] = ['income', 'expense']
const CURRENCY_SET: readonly Currency[] = ['EUR', 'THB']
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0
const isTimestamp = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0
const DAY_MS = 86_400_000
/**
 * A timestamp that is shown on screen (`exportedAt`, meta): a safe integer that
 * forms a valid Date and is not later than now + 1 day (clock skew allowance).
 * Anything else would make date formatting throw and blank the screen.
 */
const isShownTimestamp = (v: unknown, now: number): v is number =>
  isTimestamp(v) && v <= now + DAY_MS && !Number.isNaN(new Date(v).getTime())
const isKind = (v: unknown): v is Kind => (KINDS as readonly unknown[]).includes(v)
const isCurrency = (v: unknown): v is Currency => (CURRENCY_SET as readonly unknown[]).includes(v)

class Invalid extends Error {}

function fail(detail: string): never {
  throw new Invalid(detail)
}

function readCategory(v: unknown, i: number): Category {
  const at = `categories[${i}]`
  if (!isObj(v)) fail(`${at} is not an object`)
  if (!isId(v.id)) fail(`${at}.id`)
  if (!isKind(v.kind)) fail(`${at}.kind`)
  if (typeof v.name !== 'string' || v.name.trim() === '') fail(`${at}.name`)
  if (typeof v.icon !== 'string' || v.icon === '') fail(`${at}.icon`)
  if (typeof v.hidden !== 'boolean') fail(`${at}.hidden`)
  if (!Number.isSafeInteger(v.order)) fail(`${at}.order`)
  return { id: v.id, kind: v.kind, name: v.name, icon: v.icon, hidden: v.hidden, order: v.order as number }
}

function readEntry(v: unknown, i: number, categoryKinds: Map<string, Kind>): Entry {
  const at = `entries[${i}]`
  if (!isObj(v)) fail(`${at} is not an object`)
  if (!isId(v.id)) fail(`${at}.id`)
  if (!isKind(v.kind)) fail(`${at}.kind`)
  if (!isCurrency(v.currency)) fail(`${at}.currency`)
  if (!Number.isSafeInteger(v.amountMinor) || (v.amountMinor as number) <= 0) fail(`${at}.amountMinor`)
  if (typeof v.date !== 'string' || !DATE_RE.test(v.date) || !isValidDateString(v.date)) fail(`${at}.date`)
  if (!isId(v.categoryId)) fail(`${at}.categoryId`)
  const categoryKind = categoryKinds.get(v.categoryId)
  if (categoryKind === undefined) fail(`${at}.categoryId not in categories`)
  if (categoryKind !== v.kind) fail(`${at}.categoryId has the other kind`)
  if (v.note !== undefined && typeof v.note !== 'string') fail(`${at}.note`)
  if (!isTimestamp(v.createdAt)) fail(`${at}.createdAt`)
  if (!isTimestamp(v.updatedAt)) fail(`${at}.updatedAt`)
  const entry: Entry = {
    id: v.id,
    kind: v.kind,
    amountMinor: v.amountMinor as number,
    currency: v.currency,
    categoryId: v.categoryId,
    date: v.date,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  }
  if (v.note !== undefined) entry.note = v.note as string
  return entry
}

function readMeta(v: unknown, now: number): BackupMeta {
  if (!isObj(v)) fail('meta is not an object')
  if (!isShownTimestamp(v.firstUseAt, now)) fail('meta.firstUseAt')
  // Not part of a Backup (exportedAt stands in for it) and never restored, but validated if present.
  if (v.lastBackupAt !== undefined && !isShownTimestamp(v.lastBackupAt, now)) fail('meta.lastBackupAt')
  if (v.lastCurrency !== undefined && !isCurrency(v.lastCurrency)) fail('meta.lastCurrency')
  const meta: BackupMeta = { firstUseAt: v.firstUseAt }
  if (v.lastCurrency !== undefined) meta.lastCurrency = v.lastCurrency as Currency
  return meta
}

function requireUniqueIds(items: { id: string }[], what: string) {
  const seen = new Set<string>()
  for (const { id } of items) {
    if (seen.has(id)) fail(`duplicate ${what} id ${id}`)
    seen.add(id)
  }
}

/**
 * Parses and fully validates a Backup file's text. On success the returned
 * Backup is rebuilt from known fields only (unknown fields are dropped), so
 * nothing unvalidated reaches the database.
 */
export function parseBackup(text: string, now: number = Date.now()): ParseBackupResult {
  let root: unknown
  try {
    root = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
  } catch {
    return { ok: false, code: 'notJson', detail: 'not JSON' }
  }
  if (!isObj(root)) return { ok: false, code: 'notBackup', detail: 'root is not an object' }
  if (root.app !== BACKUP_APP) return { ok: false, code: 'notBackup', detail: 'app' }
  if (root.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return { ok: false, code: 'unsupportedVersion', detail: `schemaVersion ${String(root.schemaVersion)}` }
  }

  try {
    if (!isShownTimestamp(root.exportedAt, now)) fail('exportedAt')
    if (!Array.isArray(root.entries)) fail('entries is not an array')
    if (!Array.isArray(root.categories)) fail('categories is not an array')
    // Without Categories the app cannot record anything, and it never re-seeds them.
    if (root.categories.length === 0) fail('categories is empty')
    const meta = readMeta(root.meta, now)

    const categories = root.categories.map(readCategory)
    requireUniqueIds(categories, 'category')
    const categoryKinds = new Map(categories.map((c) => [c.id, c.kind]))

    const entries = root.entries.map((e, i) => readEntry(e, i, categoryKinds))
    requireUniqueIds(entries, 'entry')

    return {
      ok: true,
      backup: {
        app: BACKUP_APP,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: root.exportedAt,
        entries,
        categories,
        meta,
      },
    }
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, code: 'invalid', detail: e.message }
    throw e
  }
}
