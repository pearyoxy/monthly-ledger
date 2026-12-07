import type { Category, Kind } from '../db/schema'

export type NameError = 'empty' | 'duplicate'

export type NameCheck = { ok: true; name: string } | { ok: false; error: NameError }

export function normalizeCategoryName(name: string): string {
  return name.trim()
}

const fold = (name: string) => normalizeCategoryName(name).toLowerCase()

/**
 * Validates a Category name: not empty after trimming, and unique within its
 * kind (trimmed, case-insensitive). Hidden Categories count as taken, so
 * unhiding can never create a duplicate. `exceptId` is the Category being
 * renamed (it may keep its own name).
 */
export function checkCategoryName(
  rawName: string,
  kind: Kind,
  categories: readonly Category[],
  exceptId?: string,
): NameCheck {
  const name = normalizeCategoryName(rawName)
  if (name === '') return { ok: false, error: 'empty' }
  const key = fold(name)
  const taken = categories.some((c) => c.kind === kind && c.id !== exceptId && fold(c.name) === key)
  return taken ? { ok: false, error: 'duplicate' } : { ok: true, name }
}
