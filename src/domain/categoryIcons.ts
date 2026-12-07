/**
 * The fixed Category icon pick-set (30 emoji, includes every default Category icon).
 * Copied verbatim from the plan; do not add or reorder without changing the plan.
 */
export const CATEGORY_ICONS: readonly string[] = [
  "💼",
  "💻",
  "💰",
  "🎁",
  "📈",
  "🍜",
  "☕",
  "🛒",
  "🏠",
  "💡",
  "📱",
  "🚆",
  "✈️",
  "⛽",
  "💊",
  "🏋️",
  "🛍️",
  "👕",
  "🎬",
  "🎮",
  "📚",
  "🎓",
  "👨‍👩‍👧",
  "🐾",
  "🏦",
  "🧾",
  "🔧",
  "💇",
  "🎉",
  "📦",
]

export function isPickableIcon(icon: string): boolean {
  return CATEGORY_ICONS.includes(icon)
}
