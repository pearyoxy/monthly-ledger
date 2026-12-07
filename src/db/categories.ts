import { isPickableIcon } from '../domain/categoryIcons'
import { checkCategoryName, type NameError } from '../domain/categoryNames'
import type { Category, Kind, LedgerDB } from './schema'
import { db } from './schema'

export type CategoryError = NameError | 'badIcon' | 'notFound'
export type CategoryResult = { ok: true; category: Category } | { ok: false; error: CategoryError }

/** All Categories (including hidden ones) in display order. */
export function listCategories(database: LedgerDB = db): Promise<Category[]> {
  return database.categories.orderBy('order').toArray()
}

/** Number of Entries that use the Category. */
export function countEntriesInCategory(id: string, database: LedgerDB = db): Promise<number> {
  return database.entries.where('categoryId').equals(id).count()
}

/**
 * Adds a Category last in its kind. `order` is global across kinds, so the new
 * one gets the highest order overall (unique, and last within its kind).
 */
export function addCategory(
  input: { kind: Kind; name: string; icon: string },
  database: LedgerDB = db,
): Promise<CategoryResult> {
  return database.transaction('rw', database.categories, async (): Promise<CategoryResult> => {
    if (!isPickableIcon(input.icon)) return { ok: false, error: 'badIcon' }
    const all = await database.categories.toArray()
    const check = checkCategoryName(input.name, input.kind, all)
    if (!check.ok) return check
    const order = all.reduce((max, c) => Math.max(max, c.order), -1) + 1
    const category: Category = {
      id: crypto.randomUUID(),
      kind: input.kind,
      name: check.name,
      icon: input.icon,
      hidden: false,
      order,
    }
    await database.categories.add(category)
    return { ok: true, category }
  })
}

/** Renames and/or changes the icon of a Category. Entries are never touched. */
export function updateCategory(
  id: string,
  patch: { name?: string; icon?: string },
  database: LedgerDB = db,
): Promise<CategoryResult> {
  return database.transaction('rw', database.categories, async (): Promise<CategoryResult> => {
    const existing = await database.categories.get(id)
    if (!existing) return { ok: false, error: 'notFound' }
    const next: Category = { ...existing }
    if (patch.name !== undefined) {
      const check = checkCategoryName(patch.name, existing.kind, await database.categories.toArray(), id)
      if (!check.ok) return check
      next.name = check.name
    }
    if (patch.icon !== undefined) {
      if (!isPickableIcon(patch.icon)) return { ok: false, error: 'badIcon' }
      next.icon = patch.icon
    }
    await database.categories.put(next)
    return { ok: true, category: next }
  })
}

/**
 * Swaps the Category with its neighbour among the visible Categories of the
 * same kind. Returns false when it is already at that edge (or not found).
 */
export function moveCategory(id: string, direction: 'up' | 'down', database: LedgerDB = db): Promise<boolean> {
  return database.transaction('rw', database.categories, async () => {
    const category = await database.categories.get(id)
    if (!category || category.hidden) return false
    const siblings = (await database.categories.where('kind').equals(category.kind).sortBy('order')).filter(
      (c) => !c.hidden,
    )
    const index = siblings.findIndex((c) => c.id === id)
    const neighbour = siblings[direction === 'up' ? index - 1 : index + 1]
    if (!neighbour) return false
    await database.categories.update(category.id, { order: neighbour.order })
    await database.categories.update(neighbour.id, { order: category.order })
    return true
  })
}

/**
 * Delete rule: a Category used by any Entry is hidden (kept, not offered for
 * new Entries); an unused one is removed outright. Decided inside one
 * transaction so an Entry cannot slip in between the count and the removal.
 */
export function deleteCategory(
  id: string,
  database: LedgerDB = db,
): Promise<'hidden' | 'deleted' | 'notFound'> {
  return database.transaction('rw', database.categories, database.entries, async () => {
    if (!(await database.categories.get(id))) return 'notFound'
    if ((await countEntriesInCategory(id, database)) > 0) {
      await database.categories.update(id, { hidden: true })
      return 'hidden'
    }
    await database.categories.delete(id)
    return 'deleted'
  })
}

/** Makes a hidden Category selectable again, in its old position. */
export function unhideCategory(id: string, database: LedgerDB = db): Promise<boolean> {
  return database.transaction('rw', database.categories, async () => {
    if (!(await database.categories.get(id))) return false
    await database.categories.update(id, { hidden: false })
    return true
  })
}
