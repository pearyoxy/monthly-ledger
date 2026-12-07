import { describe, expect, it } from 'vitest'
import type { Category } from '../db/schema'
import { checkCategoryName, normalizeCategoryName } from './categoryNames'

const cat = (id: string, kind: Category['kind'], name: string, hidden = false): Category => ({
  id,
  kind,
  name,
  icon: '📦',
  hidden,
  order: 0,
})

const existing = [cat('a', 'expense', 'อาหาร'), cat('b', 'income', 'Bonus'), cat('c', 'expense', 'Gym', true)]

describe('category names', () => {
  it('normalizes by trimming', () => {
    expect(normalizeCategoryName('  อาหาร \n')).toBe('อาหาร')
  })

  it('rejects empty and whitespace-only names', () => {
    expect(checkCategoryName('', 'expense', existing)).toEqual({ ok: false, error: 'empty' })
    expect(checkCategoryName('   ', 'expense', existing)).toEqual({ ok: false, error: 'empty' })
  })

  it('rejects a duplicate in the same kind after trimming and ignoring case', () => {
    expect(checkCategoryName(' อาหาร ', 'expense', existing)).toEqual({ ok: false, error: 'duplicate' })
    expect(checkCategoryName('bonus', 'income', existing)).toEqual({ ok: false, error: 'duplicate' })
    expect(checkCategoryName('BONUS', 'income', existing)).toEqual({ ok: false, error: 'duplicate' })
  })

  it('counts hidden Categories as taken', () => {
    expect(checkCategoryName('gym', 'expense', existing)).toEqual({ ok: false, error: 'duplicate' })
  })

  it('allows the same name in the other kind', () => {
    expect(checkCategoryName('อาหาร', 'income', existing)).toEqual({ ok: true, name: 'อาหาร' })
  })

  it('ignores the Category being renamed', () => {
    expect(checkCategoryName('อาหาร', 'expense', existing, 'a')).toEqual({ ok: true, name: 'อาหาร' })
    expect(checkCategoryName('อาหาร ', 'expense', existing, 'a')).toEqual({ ok: true, name: 'อาหาร' })
  })

  it('returns the trimmed name when ok', () => {
    expect(checkCategoryName('  ค่ากาแฟ ', 'expense', existing)).toEqual({ ok: true, name: 'ค่ากาแฟ' })
  })
})
