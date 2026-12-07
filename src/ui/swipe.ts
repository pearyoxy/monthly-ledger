import { useRef, type TouchEvent } from 'react'

const MIN_DISTANCE = 60
const HORIZONTAL_BIAS = 1.5

/** Left swipe -> next Month, right swipe -> previous; short or mostly vertical movement -> null. */
export function swipeDirection(dx: number, dy: number): 'next' | 'prev' | null {
  if (Math.abs(dx) < MIN_DISTANCE) return null
  if (Math.abs(dx) < Math.abs(dy) * HORIZONTAL_BIAS) return null
  return dx < 0 ? 'next' : 'prev'
}

/** Touch handlers for a horizontally swipeable area. */
export function useHorizontalSwipe(onSwipe: (direction: 'next' | 'prev') => void) {
  const start = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart(e: TouchEvent) {
      const t = e.touches[0]
      start.current = t ? { x: t.clientX, y: t.clientY } : null
    },
    onTouchEnd(e: TouchEvent) {
      const from = start.current
      start.current = null
      const t = e.changedTouches[0]
      if (!from || !t) return
      const direction = swipeDirection(t.clientX - from.x, t.clientY - from.y)
      if (direction) onSwipe(direction)
    },
    onTouchCancel() {
      start.current = null
    },
  }
}
