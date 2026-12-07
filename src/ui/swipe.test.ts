import { describe, expect, it } from 'vitest'
import { swipeDirection } from './swipe'

describe('swipeDirection', () => {
  it('a clear swipe left goes to the next Month, right to the previous', () => {
    expect(swipeDirection(-120, 10)).toBe('next')
    expect(swipeDirection(120, -10)).toBe('prev')
  })

  it('ignores short movements', () => {
    expect(swipeDirection(-30, 0)).toBeNull()
    expect(swipeDirection(30, 0)).toBeNull()
  })

  it('ignores mostly vertical movements (scrolling)', () => {
    expect(swipeDirection(-80, 120)).toBeNull()
    expect(swipeDirection(80, -90)).toBeNull()
  })
})
