import type { Category, LedgerDB } from './schema'
import { db } from './schema'

/** All Categories (including hidden ones) in display order. */
export function listCategories(database: LedgerDB = db): Promise<Category[]> {
  return database.categories.orderBy('order').toArray()
}
