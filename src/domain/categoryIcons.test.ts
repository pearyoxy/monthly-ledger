import { describe, expect, it } from 'vitest'
import { DEFAULT_CATEGORIES } from '../db/schema'
import { CATEGORY_ICONS, isPickableIcon } from './categoryIcons'

const PLAN_SET = '💼 💻 💰 🎁 📈 🍜 ☕ 🛒 🏠 💡 📱 🚆 ✈️ ⛽ 💊 🏋️ 🛍️ 👕 🎬 🎮 📚 🎓 👨‍👩‍👧 🐾 🏦 🧾 🔧 💇 🎉 📦'

describe('category icon pick-set', () => {
  it('is exactly the 30 emoji of the plan, in order', () => {
    expect(CATEGORY_ICONS).toHaveLength(30)
    expect([...CATEGORY_ICONS]).toEqual(PLAN_SET.split(' '))
    expect(new Set(CATEGORY_ICONS).size).toBe(30)
  })

  it('includes every default Category icon', () => {
    for (const c of DEFAULT_CATEGORIES) expect(isPickableIcon(c.icon), c.name).toBe(true)
  })

  it('rejects anything outside the set', () => {
    expect(isPickableIcon('🦄')).toBe(false)
    expect(isPickableIcon('')).toBe(false)
    expect(isPickableIcon('✈')).toBe(false)
  })
})
