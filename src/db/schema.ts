import Dexie, { type EntityTable } from 'dexie'

export type Kind = 'income' | 'expense'
export type Currency = 'EUR' | 'THB'

export interface Entry {
  id: string
  kind: Kind
  /** Integer minor units (cents / satang), always > 0. */
  amountMinor: number
  currency: Currency
  categoryId: string
  /** Local calendar date, YYYY-MM-DD. Never shifted by timezone conversion. */
  date: string
  note?: string
  createdAt: number
  updatedAt: number
}

export interface Category {
  id: string
  kind: Kind
  name: string
  /** Exactly one emoji. */
  icon: string
  hidden: boolean
  order: number
}

/** Single-row table; the row's id is always META_ID. */
export interface Meta {
  id: typeof META_ID
  lastCurrency?: Currency
  lastBackupAt?: number
  firstUseAt: number
  persisted: boolean
  /** True once the one-time navigator.storage.persist() request has been made. */
  persistRequested?: boolean
}

export const META_ID = 'app' as const

/** IndexedDB database name. The github.io origin is shared with other Pages sites. */
export const DB_NAME = 'monthly-ledger'

export class LedgerDB extends Dexie {
  entries!: EntityTable<Entry, 'id'>
  categories!: EntityTable<Category, 'id'>
  meta!: EntityTable<Meta, 'id'>

  constructor(name: string = DB_NAME) {
    super(name)
    this.version(1).stores({
      entries: 'id, date, categoryId, [currency+date], createdAt',
      categories: 'id, kind, order',
      meta: 'id',
    })
  }
}

export const db = new LedgerDB()

/** Default Categories in seeding order (Income first, then Expense). */
export const DEFAULT_CATEGORIES: ReadonlyArray<Pick<Category, 'kind' | 'icon' | 'name'>> = [
  { kind: 'income', icon: '💼', name: 'เงินเดือน' },
  { kind: 'income', icon: '💻', name: 'ฟรีแลนซ์/งานเสริม' },
  { kind: 'income', icon: '💰', name: 'รายได้อื่น' },
  { kind: 'expense', icon: '🍜', name: 'อาหาร' },
  { kind: 'expense', icon: '🛒', name: 'ของใช้/ซูเปอร์มาร์เก็ต' },
  { kind: 'expense', icon: '🏠', name: 'ที่พัก/ค่าเช่า' },
  { kind: 'expense', icon: '💡', name: 'บิล/ค่าน้ำไฟเน็ต' },
  { kind: 'expense', icon: '🚆', name: 'เดินทาง' },
  { kind: 'expense', icon: '💊', name: 'สุขภาพ' },
  { kind: 'expense', icon: '🛍️', name: 'ช้อปปิ้ง' },
  { kind: 'expense', icon: '🎬', name: 'บันเทิง' },
  { kind: 'expense', icon: '👨‍👩‍👧', name: 'ส่งเงินครอบครัว' },
  { kind: 'expense', icon: '🏦', name: 'ค่าธรรมเนียม' },
  { kind: 'expense', icon: '📦', name: 'อื่นๆ' },
]

/**
 * First-launch seeding: inserts the default Categories and the meta row
 * (firstUseAt = now) in one transaction. The meta row's existence is the
 * "already seeded" marker, so this is idempotent across reloads and safe to
 * call concurrently. Returns true only for the call that did the seeding.
 */
export async function seedIfFirstLaunch(
  database: LedgerDB,
  now: () => number = Date.now,
): Promise<boolean> {
  return database.transaction('rw', database.categories, database.meta, async () => {
    if (await database.meta.get(META_ID)) return false
    await database.categories.bulkAdd(
      DEFAULT_CATEGORIES.map((c, order) => ({
        id: crypto.randomUUID(),
        kind: c.kind,
        name: c.name,
        icon: c.icon,
        hidden: false,
        order,
      })),
    )
    await database.meta.add({ id: META_ID, firstUseAt: now(), persisted: false })
    return true
  })
}
